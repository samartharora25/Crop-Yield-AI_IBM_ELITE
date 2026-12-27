"""Train and evaluate crop yield prediction models on yield_df.csv.

Replaces the legacy Colab artifact (which accidentally trained on pesticides.csv
due to os.listdir(path)[0]) with a deduplicated, leak-free crop yield model
and exports both regression and yield-tier classification metrics.
"""

from __future__ import annotations

import json
from datetime import datetime, timezone
from pathlib import Path

import joblib
import numpy as np
import pandas as pd
from sklearn.ensemble import (
    ExtraTreesRegressor,
    GradientBoostingRegressor,
    HistGradientBoostingRegressor,
    RandomForestRegressor,
)
from sklearn.metrics import (
    accuracy_score,
    confusion_matrix,
    f1_score,
    mean_absolute_error,
    mean_absolute_percentage_error,
    mean_squared_error,
    precision_recall_fscore_support,
    precision_score,
    recall_score,
    r2_score,
)
from sklearn.model_selection import KFold, cross_val_score, train_test_split
from sklearn.preprocessing import LabelEncoder, StandardScaler
from sklearn.tree import DecisionTreeRegressor

ROOT = Path(__file__).resolve().parent
DATA_PATH = ROOT / "yield_df.csv"
MODEL_PATH = ROOT / "crop_yield_predictor.pkl"
SCALER_PATH = ROOT / "feature_scaler.pkl"
ENCODERS_PATH = ROOT / "label_encoders.pkl"
MODEL_INFO_PATH = ROOT / "model_info.json"
INSIGHTS_PATH = ROOT / "dataset_insights.json"

FEATURE_COLS = [
    "Area",
    "Item",
    "Year",
    "average_rain_fall_mm_per_year",
    "pesticides_tonnes",
    "avg_temp",
]
TARGET_COL = "hg/ha_yield"
TIER_LABELS = ["Low", "Medium", "High"]


def assign_tiers(values: np.ndarray, items: np.ndarray, thresholds: dict[str, list[float]]) -> np.ndarray:
    """Assign each yield value to Low / Medium / High using per-crop train tertiles."""
    tiers = np.empty(len(values), dtype=object)
    for i, (val, item) in enumerate(zip(values, items)):
        q1, q2 = thresholds[str(item)]
        if val <= q1:
            tiers[i] = "Low"
        elif val <= q2:
            tiers[i] = "Medium"
        else:
            tiers[i] = "High"
    return tiers


def evaluate_predictions(
    y_true: np.ndarray,
    y_pred: np.ndarray,
    items_test: np.ndarray,
    thresholds: dict[str, list[float]],
) -> dict:
    """Compute regression metrics and derived per-crop yield-tier classification metrics."""
    r2 = float(r2_score(y_true, y_pred))
    rmse = float(np.sqrt(mean_squared_error(y_true, y_pred)))
    mae = float(mean_absolute_error(y_true, y_pred))
    mape = float(mean_absolute_percentage_error(np.maximum(y_true, 1.0), y_pred))

    rel_err = np.abs(y_true - y_pred) / np.maximum(y_true, 1.0)
    within_10 = float(np.mean(rel_err <= 0.10))
    within_20 = float(np.mean(rel_err <= 0.20))

    true_tiers = assign_tiers(y_true, items_test, thresholds)
    pred_tiers = assign_tiers(y_pred, items_test, thresholds)

    accuracy = float(accuracy_score(true_tiers, pred_tiers))
    precision_weighted = float(precision_score(true_tiers, pred_tiers, labels=TIER_LABELS, average="weighted", zero_division=0))
    recall_weighted = float(recall_score(true_tiers, pred_tiers, labels=TIER_LABELS, average="weighted", zero_division=0))
    f1_weighted = float(f1_score(true_tiers, pred_tiers, labels=TIER_LABELS, average="weighted", zero_division=0))

    precision_macro = float(precision_score(true_tiers, pred_tiers, labels=TIER_LABELS, average="macro", zero_division=0))
    recall_macro = float(recall_score(true_tiers, pred_tiers, labels=TIER_LABELS, average="macro", zero_division=0))
    f1_macro = float(f1_score(true_tiers, pred_tiers, labels=TIER_LABELS, average="macro", zero_division=0))

    per_p, per_r, per_f1, per_sup = precision_recall_fscore_support(
        true_tiers, pred_tiers, labels=TIER_LABELS, zero_division=0
    )
    per_class = [
        {
            "label": label,
            "precision": round(float(p), 4),
            "recall": round(float(r), 4),
            "f1": round(float(f), 4),
            "support": int(s),
        }
        for label, p, r, f, s in zip(TIER_LABELS, per_p, per_r, per_f1, per_sup)
    ]

    cm = confusion_matrix(true_tiers, pred_tiers, labels=TIER_LABELS).tolist()

    return {
        "regression": {
            "R2_score": round(r2, 4),
            "RMSE": round(rmse, 2),
            "MAE": round(mae, 2),
            "MAPE": round(mape, 4),
            "within_10_pct_accuracy": round(within_10, 4),
            "within_20_pct_accuracy": round(within_20, 4),
        },
        "classification": {
            "method": "Per-crop yield tertiles (Low / Medium / High) fitted strictly on training data",
            "labels": TIER_LABELS,
            "accuracy": round(accuracy, 4),
            "precision": round(precision_weighted, 4),
            "recall": round(recall_weighted, 4),
            "f1_score": round(f1_weighted, 4),
            "precision_macro": round(precision_macro, 4),
            "recall_macro": round(recall_macro, 4),
            "f1_macro": round(f1_macro, 4),
            "per_class": per_class,
            "confusion_matrix": cm,
        },
    }


def build_insights(df: pd.DataFrame, thresholds: dict[str, list[float]]) -> dict:
    """Precompute dataset-level analytics for the frontend explorer."""
    crop_summary = []
    for crop, g in df.groupby("Item"):
        crop_summary.append(
            {
                "crop": str(crop),
                "avg_yield": round(float(g[TARGET_COL].mean()), 1),
                "median_yield": round(float(g[TARGET_COL].median()), 1),
                "min_yield": round(float(g[TARGET_COL].min()), 1),
                "max_yield": round(float(g[TARGET_COL].max()), 1),
                "avg_rainfall": round(float(g["average_rain_fall_mm_per_year"].mean()), 1),
                "avg_pesticides": round(float(g["pesticides_tonnes"].mean()), 1),
                "avg_temp": round(float(g["avg_temp"].mean()), 2),
                "records": int(len(g)),
                "countries": int(g["Area"].nunique()),
                "tiers": {
                    "q1": round(float(thresholds[str(crop)][0]), 1),
                    "q2": round(float(thresholds[str(crop)][1]), 1),
                },
            }
        )
    crop_summary.sort(key=lambda x: x["avg_yield"], reverse=True)

    yearly = []
    for year, g in df.groupby("Year"):
        yearly.append(
            {
                "year": int(year),
                "avg_yield": round(float(g[TARGET_COL].mean()), 1),
                "median_yield": round(float(g[TARGET_COL].median()), 1),
                "avg_rainfall": round(float(g["average_rain_fall_mm_per_year"].mean()), 1),
                "avg_temp": round(float(g["avg_temp"].mean()), 2),
                "records": int(len(g)),
            }
        )

    top_regions = []
    for area, g in df.groupby("Area"):
        if len(g) >= 50:
            top_regions.append(
                {
                    "area": str(area),
                    "avg_yield": round(float(g[TARGET_COL].mean()), 1),
                    "avg_rainfall": round(float(g["average_rain_fall_mm_per_year"].mean()), 1),
                    "avg_temp": round(float(g["avg_temp"].mean()), 2),
                    "avg_pesticides": round(float(g["pesticides_tonnes"].mean()), 1),
                    "crops": int(g["Item"].nunique()),
                    "records": int(len(g)),
                }
            )
    top_regions.sort(key=lambda x: x["avg_yield"], reverse=True)

    # Defaults per (Area, Item) so the UI can autofill realistic climate baselines
    pair_defaults: dict[str, dict[str, float]] = {}
    for (area, item), g in df.groupby(["Area", "Item"]):
        pair_defaults[f"{area}||{item}"] = {
            "rainfall": round(float(g["average_rain_fall_mm_per_year"].median()), 1),
            "pesticides": round(float(g["pesticides_tonnes"].median()), 1),
            "temp": round(float(g["avg_temp"].median()), 2),
            "historical_avg_yield": round(float(g[TARGET_COL].mean()), 1),
            "historical_latest_yield": round(float(g.sort_values("Year")[TARGET_COL].iloc[-1]), 1),
            "latest_year": int(g["Year"].max()),
            "records": int(len(g)),
        }

    area_crops: dict[str, list[str]] = {}
    for area, g in df.groupby("Area"):
        area_crops[str(area)] = sorted(str(x) for x in g["Item"].unique())

    return {
        "crop_summary": crop_summary,
        "yearly_trend": yearly,
        "top_regions": top_regions[:12],
        "pair_defaults": pair_defaults,
        "area_crops": area_crops,
        "feature_ranges": {
            "Year": {"min": int(df["Year"].min()), "max": int(df["Year"].max()), "median": int(df["Year"].median())},
            "average_rain_fall_mm_per_year": {
                "min": round(float(df["average_rain_fall_mm_per_year"].min()), 1),
                "max": round(float(df["average_rain_fall_mm_per_year"].max()), 1),
                "median": round(float(df["average_rain_fall_mm_per_year"].median()), 1),
            },
            "pesticides_tonnes": {
                "min": round(float(df["pesticides_tonnes"].min()), 2),
                "max": round(float(df["pesticides_tonnes"].max()), 1),
                "median": round(float(df["pesticides_tonnes"].median()), 1),
            },
            "avg_temp": {
                "min": round(float(df["avg_temp"].min()), 2),
                "max": round(float(df["avg_temp"].max()), 2),
                "median": round(float(df["avg_temp"].median()), 2),
            },
        },
    }


def main() -> None:
    print(f"Loading dataset from {DATA_PATH} ...")
    raw = pd.read_csv(DATA_PATH)
    raw_rows = int(len(raw))
    df = raw.drop(columns=[c for c in raw.columns if c.startswith("Unnamed")], errors="ignore")
    df = df.dropna(subset=FEATURE_COLS + [TARGET_COL]).drop_duplicates().reset_index(drop=True)
    clean_rows = int(len(df))
    print(f"Rows: {raw_rows} raw -> {clean_rows} unique after deduplication ({raw_rows - clean_rows} duplicates removed)")

    # Encode categorical columns
    encoders: dict[str, LabelEncoder] = {}
    X = df[FEATURE_COLS].copy()
    for col in ["Area", "Item"]:
        le = LabelEncoder()
        X[col] = le.fit_transform(X[col].astype(str))
        encoders[col] = le

    y = df[TARGET_COL].astype(float).to_numpy()
    items_raw = df["Item"].astype(str).to_numpy()

    idx_train, idx_test = train_test_split(
        np.arange(len(df)),
        test_size=0.20,
        random_state=42,
        stratify=df["Item"],
    )

    X_train_df = X.iloc[idx_train].copy()
    X_test_df = X.iloc[idx_test].copy()
    y_train = y[idx_train]
    y_test = y[idx_test]
    items_train = items_raw[idx_train]
    items_test = items_raw[idx_test]

    # Fit per-crop tertile thresholds strictly on training split (no leakage)
    thresholds: dict[str, list[float]] = {}
    train_item_df = pd.DataFrame({"Item": items_train, "y": y_train})
    for crop, g in train_item_df.groupby("Item"):
        q1, q2 = np.quantile(g["y"].to_numpy(), [1 / 3, 2 / 3])
        thresholds[str(crop)] = [round(float(q1), 2), round(float(q2), 2)]

    # Fit scaler strictly on training split
    scaler = StandardScaler()
    X_train_scaled = scaler.fit_transform(X_train_df)
    X_test_scaled = scaler.transform(X_test_df)

    candidates = {
        "Random Forest": RandomForestRegressor(
            n_estimators=100,
            max_depth=None,
            min_samples_leaf=1,
            random_state=42,
            n_jobs=1,
        ),
        "Extra Trees": ExtraTreesRegressor(
            n_estimators=100,
            max_depth=None,
            min_samples_leaf=1,
            random_state=42,
            n_jobs=1,
        ),
        "HistGradientBoosting": HistGradientBoostingRegressor(
            max_iter=250,
            learning_rate=0.08,
            max_leaf_nodes=63,
            random_state=42,
        ),
        "Gradient Boosting": GradientBoostingRegressor(
            n_estimators=140,
            learning_rate=0.1,
            max_depth=4,
            random_state=42,
        ),
        "Decision Tree": DecisionTreeRegressor(
            max_depth=None,
            min_samples_leaf=2,
            random_state=42,
        ),
    }

    kf = KFold(n_splits=5, shuffle=True, random_state=42)
    comparison = []
    fitted: dict[str, object] = {}
    evals: dict[str, dict] = {}
    preds_map: dict[str, np.ndarray] = {}

    for name, est in candidates.items():
        print(f"Training {name} ...", flush=True)
        est.fit(X_train_scaled, y_train)
        preds = np.clip(est.predict(X_test_scaled), 0.0, None)
        ev = evaluate_predictions(y_test, preds, items_test, thresholds)
        cv_scores = cross_val_score(est, X_train_scaled, y_train, cv=kf, scoring="r2", n_jobs=1)
        cv_mean = float(cv_scores.mean())
        cv_std = float(cv_scores.std())

        fitted[name] = est
        evals[name] = ev
        preds_map[name] = preds

        entry = {
            "name": name,
            "cv_r2_mean": round(cv_mean, 4),
            "cv_r2_std": round(cv_std, 4),
            **ev["regression"],
            "accuracy": ev["classification"]["accuracy"],
            "precision": ev["classification"]["precision"],
            "recall": ev["classification"]["recall"],
            "f1_score": ev["classification"]["f1_score"],
            "f1_macro": ev["classification"]["f1_macro"],
        }
        comparison.append(entry)
        print(
            f"  R2={ev['regression']['R2_score']:.4f} | CV_R2={cv_mean:.4f} | "
            f"RMSE={ev['regression']['RMSE']:.1f} | MAE={ev['regression']['MAE']:.1f} | "
            f"Acc={ev['classification']['accuracy']:.4f} | P={ev['classification']['precision']:.4f} | "
            f"R={ev['classification']['recall']:.4f} | F1={ev['classification']['f1_score']:.4f}",
            flush=True,
        )

    # Select best model by R2 score
    comparison.sort(key=lambda r: r["R2_score"], reverse=True)
    best_name = comparison[0]["name"]
    best_model = fitted[best_name]
    best_eval = evals[best_name]
    best_preds = preds_map[best_name]
    print(f"\nBest model selected: {best_name} (R2={comparison[0]['R2_score']:.4f}, F1={comparison[0]['f1_score']:.4f})")

    # Feature importance
    if hasattr(best_model, "feature_importances_"):
        raw_imp = best_model.feature_importances_
    else:
        from sklearn.inspection import permutation_importance

        pi = permutation_importance(best_model, X_test_scaled, y_test, n_repeats=5, random_state=42, n_jobs=1)
        raw_imp = np.clip(pi.importances_mean, 0.0, None)
    imp_sum = float(np.sum(raw_imp)) or 1.0
    display_labels = {
        "Area": "Country / Region",
        "Item": "Crop Type",
        "Year": "Harvest Year",
        "average_rain_fall_mm_per_year": "Annual Rainfall (mm)",
        "pesticides_tonnes": "Pesticides (tonnes)",
        "avg_temp": "Avg Temperature (°C)",
    }
    feature_importance = sorted(
        [
            {
                "feature": col,
                "label": display_labels[col],
                "importance": round(float(val / imp_sum), 4),
            }
            for col, val in zip(FEATURE_COLS, raw_imp)
        ],
        key=lambda x: x["importance"],
        reverse=True,
    )

    # Representative actual vs predicted sample for scatter plot
    rng = np.random.default_rng(42)
    sample_idx = rng.choice(len(y_test), size=min(180, len(y_test)), replace=False)
    scatter_sample = [
        {
            "actual": round(float(y_test[i]), 1),
            "predicted": round(float(best_preds[i]), 1),
            "crop": str(items_test[i]),
            "area": str(df["Area"].iloc[idx_test[i]]),
        }
        for i in sample_idx
    ]

    # Save artifacts (compress=3 keeps RandomForest/ExtraTrees compact)
    joblib.dump(best_model, MODEL_PATH, compress=3)
    joblib.dump(scaler, SCALER_PATH)
    joblib.dump(encoders, ENCODERS_PATH)

    legacy_enc = ROOT / "label_encoders (1).pkl"
    if legacy_enc.exists():
        legacy_enc.unlink()
        print(f"Removed stray duplicate {legacy_enc.name}")

    best_entry = comparison[0]
    model_info = {
        "model_type": best_name,
        "dataset": "yield_df.csv (FAO / Kaggle Crop Yield Prediction Dataset)",
        "trained_at": datetime.now(timezone.utc).isoformat(),
        "target": TARGET_COL,
        "target_unit": "hg/ha",
        "feature_names": FEATURE_COLS,
        "dataset_summary": {
            "raw_rows": raw_rows,
            "deduplicated_rows": clean_rows,
            "duplicates_removed": raw_rows - clean_rows,
            "train_rows": int(len(idx_train)),
            "test_rows": int(len(idx_test)),
            "countries": int(df["Area"].nunique()),
            "crops": int(df["Item"].nunique()),
            "year_min": int(df["Year"].min()),
            "year_max": int(df["Year"].max()),
            "years_covered": int(df["Year"].nunique()),
        },
        "performance_metrics": {
            **best_eval["regression"],
            "cv_r2_mean": best_entry["cv_r2_mean"],
            "cv_r2_std": best_entry["cv_r2_std"],
        },
        "classification_metrics": best_eval["classification"],
        "tier_thresholds": thresholds,
        "model_comparison": comparison,
        "feature_importance": feature_importance,
        "scatter_sample": scatter_sample,
        "previous_artifact_note": (
            "The original Colab-exported model accidentally loaded csv_files[0] "
            "(pesticides.csv, 4,349 rows) instead of yield_df.csv. This model is "
            "retrained cleanly on deduplicated yield_df.csv crop yield data."
        ),
    }

    insights = build_insights(df, thresholds)

    MODEL_INFO_PATH.write_text(json.dumps(model_info, indent=2), encoding="utf-8")
    INSIGHTS_PATH.write_text(json.dumps(insights, indent=2), encoding="utf-8")

    print(
        f"\nSaved artifacts:\n"
        f"  {MODEL_PATH.name} ({MODEL_PATH.stat().st_size / (1024 * 1024):.2f} MB)\n"
        f"  {SCALER_PATH.name}\n"
        f"  {ENCODERS_PATH.name}\n"
        f"  {MODEL_INFO_PATH.name}\n"
        f"  {INSIGHTS_PATH.name}"
    )


if __name__ == "__main__":
    main()
