"""Flask API (Vercel serverless entrypoint + local server) for Crop Yield AI."""

from __future__ import annotations

import json
import os
import traceback
from pathlib import Path
from typing import Any
from urllib.parse import parse_qs, urlencode

import joblib
import numpy as np
from flask import Flask, jsonify, request, send_from_directory
from flask_cors import CORS

API_DIR = Path(__file__).resolve().parent
CANDIDATE_ROOTS = [API_DIR.parent, Path.cwd()]
ROOT = next(
    (p for p in CANDIDATE_ROOTS if (p / "crop_yield_predictor.pkl").exists()),
    API_DIR.parent,
)

MODEL_PATH = ROOT / "crop_yield_predictor.pkl"
SCALER_PATH = ROOT / "feature_scaler.pkl"
ENCODERS_PATH = ROOT / "label_encoders.pkl"
MODEL_INFO_PATH = ROOT / "model_info.json"
INSIGHTS_PATH = ROOT / "dataset_insights.json"
FRONTEND_DIST = ROOT / "frontend" / "dist"

app = Flask(__name__, static_folder=None)


class _VercelPathMiddleware:
    """Restore original PATH_INFO when Vercel rewrites routes to /api/index.py?__path=..."""

    def __init__(self, wsgi_app: Any) -> None:
        self.wsgi_app = wsgi_app

    def __call__(self, environ: dict[str, Any], start_response: Any) -> Any:
        qs = environ.get("QUERY_STRING", "")
        if "__path=" in qs:
            params = parse_qs(qs, keep_blank_values=True)
            mapped = params.pop("__path", [None])[0]
            if mapped and mapped.startswith("/"):
                environ["PATH_INFO"] = mapped
                environ["QUERY_STRING"] = urlencode(params, doseq=True)
        return self.wsgi_app(environ, start_response)


app.wsgi_app = _VercelPathMiddleware(app.wsgi_app)  # type: ignore[assignment]

CORS(
    app,
    resources={
        r"/api/*": {"origins": "*"},
        r"/predict": {"origins": "*"},
        r"/health": {"origins": "*"},
    },
)

# Lazy-loaded runtime state (keeps import fast and surfaces clear errors on /health)
_STATE: dict[str, Any] = {}
_LOAD_ERROR: str | None = None


def _get_state() -> dict[str, Any]:
    global _LOAD_ERROR
    if _STATE:
        return _STATE
    try:
        model = joblib.load(MODEL_PATH)
        scaler = joblib.load(SCALER_PATH)
        encoders = joblib.load(ENCODERS_PATH)
        model_info: dict[str, Any] = json.loads(MODEL_INFO_PATH.read_text(encoding="utf-8"))
        insights: dict[str, Any] = json.loads(INSIGHTS_PATH.read_text(encoding="utf-8"))

        _STATE.update(
            {
                "model": model,
                "scaler_mean": np.asarray(scaler.mean_, dtype=np.float64),
                "scaler_scale": np.asarray(scaler.scale_, dtype=np.float64),
                "encoders": encoders,
                "model_info": model_info,
                "insights": insights,
                "countries": sorted(str(x) for x in encoders["Area"].classes_),
                "crops": sorted(str(x) for x in encoders["Item"].classes_),
                "crop_summary_map": {c["crop"]: c for c in insights["crop_summary"]},
                "pair_defaults": insights["pair_defaults"],
            }
        )
        _LOAD_ERROR = None
        return _STATE
    except Exception:
        _LOAD_ERROR = traceback.format_exc()
        raise


def _predict_single(
    state: dict[str, Any],
    area: str,
    item: str,
    year: float,
    rainfall: float,
    pesticides: float,
    temp: float,
) -> float:
    area_enc = float(state["encoders"]["Area"].transform([area])[0])
    item_enc = float(state["encoders"]["Item"].transform([item])[0])
    row = np.array([[area_enc, item_enc, year, rainfall, pesticides, temp]], dtype=np.float64)
    # Exact StandardScaler transform without pandas runtime dependency
    row_scaled = (row - state["scaler_mean"]) / state["scaler_scale"]
    pred = float(state["model"].predict(row_scaled)[0])
    return max(0.0, pred)


def _classify_tier(state: dict[str, Any], value: float, item: str) -> str:
    q1, q2 = state["model_info"]["tier_thresholds"][item]
    if value <= q1:
        return "Low"
    if value <= q2:
        return "Medium"
    return "High"


def _build_recommendations(
    state: dict[str, Any],
    area: str,
    item: str,
    rainfall: float,
    pesticides: float,
    temp: float,
    base_pred: float,
    sensitivity: list[dict[str, Any]],
) -> list[dict[str, str]]:
    recs: list[dict[str, str]] = []
    crop_stats = state["crop_summary_map"].get(item)

    if crop_stats:
        rain_avg = float(crop_stats["avg_rainfall"])
        temp_avg = float(crop_stats["avg_temp"])
        pest_avg = float(crop_stats["avg_pesticides"])

        rain_diff_pct = ((rainfall - rain_avg) / rain_avg) * 100 if rain_avg else 0.0
        if rain_diff_pct < -20:
            recs.append(
                {
                    "title": "Irrigation buffer recommended",
                    "detail": (
                        f"Annual rainfall ({rainfall:.0f} mm) sits {abs(rain_diff_pct):.0f}% below the "
                        f"historical mean for {item} ({rain_avg:.0f} mm). Supplemental irrigation helps protect yield."
                    ),
                    "impact": "High priority",
                }
            )
        elif rain_diff_pct > 30:
            recs.append(
                {
                    "title": "Drainage & runoff management",
                    "detail": (
                        f"Rainfall ({rainfall:.0f} mm) exceeds the {item} average ({rain_avg:.0f} mm) by "
                        f"{rain_diff_pct:.0f}%. Prioritize field drainage and fungal monitoring."
                    ),
                    "impact": "Medium priority",
                }
            )

        temp_delta = temp - temp_avg
        if abs(temp_delta) >= 2.5:
            direction = "above" if temp_delta > 0 else "below"
            advice = "heat-tolerant cultivars and mulching" if temp_delta > 0 else "planting-window adjustment"
            recs.append(
                {
                    "title": f"Thermal variance ({temp_delta:+.1f}°C vs crop mean)",
                    "detail": (
                        f"Average temperature ({temp:.1f}°C) is {abs(temp_delta):.1f}°C {direction} the "
                        f"{item} benchmark ({temp_avg:.1f}°C). Consider {advice}."
                    ),
                    "impact": "Medium priority",
                }
            )

        if pesticides > pest_avg * 1.4:
            recs.append(
                {
                    "title": "Audit pesticide efficiency",
                    "detail": (
                        f"Input ({pesticides:,.0f} t) is well above the dataset average for {item} "
                        f"({pest_avg:,.0f} t). Integrated pest management may cut cost without yield loss."
                    ),
                    "impact": "Cost optimization",
                }
            )

    best_shift = max(sensitivity, key=lambda s: abs(s["delta_pct"]), default=None)
    if best_shift and abs(best_shift["delta_pct"]) >= 0.5:
        direction_word = "lifts" if best_shift["delta_pct"] > 0 else "reduces"
        recs.append(
            {
                "title": f"Highest model sensitivity: {best_shift['factor']}",
                "detail": (
                    f"Testing {best_shift['scenario']} in the live model {direction_word} predicted yield by "
                    f"{abs(best_shift['delta_pct']):.1f}% ({best_shift['delta_hg_ha']:+,.0f} hg/ha) for {item} in {area}."
                ),
                "impact": f"{best_shift['delta_pct']:+.1f}% simulated",
            }
        )

    if not recs:
        recs.append(
            {
                "title": "Conditions aligned with benchmark",
                "detail": (
                    f"Rainfall, temperature, and pesticide inputs align closely with historical medians "
                    f"for {item} (predicted {base_pred:,.0f} hg/ha). Maintain current agronomic schedule."
                ),
                "impact": "Balanced profile",
            }
        )

    return recs[:4]


@app.route("/health")
def health():
    try:
        state = _get_state()
        model_info = state["model_info"]
        return jsonify(
            {
                "status": "healthy",
                "model_type": model_info["model_type"],
                "r2_score": model_info["performance_metrics"]["R2_score"],
                "accuracy": model_info["classification_metrics"]["accuracy"],
                "f1_score": model_info["classification_metrics"]["f1_score"],
                "frontend_built": (FRONTEND_DIST / "index.html").exists(),
            }
        )
    except Exception as exc:
        return (
            jsonify(
                {
                    "status": "error",
                    "error": str(exc),
                    "root": str(ROOT),
                    "model_exists": MODEL_PATH.exists(),
                    "traceback": _LOAD_ERROR,
                }
            ),
            500,
        )


@app.route("/api/metadata")
def api_metadata():
    try:
        state = _get_state()
        return jsonify(
            {
                "countries": state["countries"],
                "crops": state["crops"],
                "area_crops": state["insights"]["area_crops"],
                "feature_ranges": state["insights"]["feature_ranges"],
                "pair_defaults": state["pair_defaults"],
                "tier_thresholds": state["model_info"]["tier_thresholds"],
                "model_type": state["model_info"]["model_type"],
                "dataset_summary": state["model_info"]["dataset_summary"],
            }
        )
    except Exception as exc:
        return jsonify({"error": f"Failed to load model metadata: {exc}"}), 500


@app.route("/api/metrics")
def api_metrics():
    try:
        state = _get_state()
        return jsonify(state["model_info"])
    except Exception as exc:
        return jsonify({"error": f"Failed to load metrics: {exc}"}), 500


@app.route("/api/insights")
def api_insights():
    try:
        state = _get_state()
        return jsonify(
            {
                "crop_summary": state["insights"]["crop_summary"],
                "yearly_trend": state["insights"]["yearly_trend"],
                "top_regions": state["insights"]["top_regions"],
                "dataset_summary": state["model_info"]["dataset_summary"],
            }
        )
    except Exception as exc:
        return jsonify({"error": f"Failed to load insights: {exc}"}), 500


@app.route("/api/predict", methods=["POST"])
@app.route("/predict", methods=["POST"])
def predict():
    try:
        state = _get_state()
    except Exception as exc:
        return jsonify({"error": f"Model failed to initialize: {exc}"}), 500

    data = request.get_json(silent=True) or {}
    area = str(data.get("Area", data.get("area", ""))).strip()
    item = str(data.get("Item", data.get("item", ""))).strip()

    if area not in state["countries"]:
        return jsonify({"error": f"Unknown country/region '{area}'. Select from /api/metadata."}), 400
    if item not in state["crops"]:
        return jsonify({"error": f"Unknown crop '{item}'. Select from /api/metadata."}), 400

    try:
        year = float(data.get("Year", data.get("year", 2013)))
        rainfall = float(data.get("average_rain_fall_mm_per_year", data.get("rainfall", 1083.0)))
        pesticides = float(data.get("pesticides_tonnes", data.get("pesticides", 17500.0)))
        temp = float(data.get("avg_temp", data.get("temp", 20.5)))
    except (TypeError, ValueError):
        return jsonify({"error": "Numeric fields (year, rainfall, pesticides, temp) must be valid numbers."}), 400

    if not (1950 <= year <= 2050):
        return jsonify({"error": "Year must be between 1950 and 2050."}), 400
    if rainfall < 0 or rainfall > 10000:
        return jsonify({"error": "Rainfall must be between 0 and 10,000 mm/year."}), 400
    if pesticides < 0 or pesticides > 1_000_000:
        return jsonify({"error": "Pesticides must be between 0 and 1,000,000 tonnes."}), 400
    if temp < -20 or temp > 55:
        return jsonify({"error": "Average temperature must be between -20°C and 55°C."}), 400

    pred_hg_ha = _predict_single(state, area, item, year, rainfall, pesticides, temp)
    tier = _classify_tier(state, pred_hg_ha, item)
    model_info = state["model_info"]
    q1, q2 = model_info["tier_thresholds"][item]

    scenarios = [
        ("Rainfall", "+15% rainfall", area, item, year, rainfall * 1.15, pesticides, temp),
        ("Rainfall", "-15% rainfall", area, item, year, max(0.0, rainfall * 0.85), pesticides, temp),
        ("Temperature", "+1.5°C warmer", area, item, year, rainfall, pesticides, temp + 1.5),
        ("Temperature", "-1.5°C cooler", area, item, year, rainfall, pesticides, temp - 1.5),
        ("Pesticides", "+20% pesticides", area, item, year, rainfall, pesticides * 1.20, temp),
        ("Pesticides", "-20% pesticides", area, item, year, rainfall, max(0.0, pesticides * 0.80), temp),
    ]
    sensitivity = []
    for factor, label, *args in scenarios:
        alt_pred = _predict_single(state, *args)
        delta = alt_pred - pred_hg_ha
        delta_pct = (delta / pred_hg_ha * 100.0) if pred_hg_ha > 0 else 0.0
        sensitivity.append(
            {
                "factor": factor,
                "scenario": label,
                "predicted_hg_ha": round(alt_pred, 1),
                "delta_hg_ha": round(delta, 1),
                "delta_pct": round(delta_pct, 2),
            }
        )

    pair_key = f"{area}||{item}"
    pair_info = state["pair_defaults"].get(pair_key)
    crop_stats = state["crop_summary_map"].get(item)
    recommendations = _build_recommendations(state, area, item, rainfall, pesticides, temp, pred_hg_ha, sensitivity)

    return jsonify(
        {
            "predicted_yield": round(pred_hg_ha, 1),
            "predicted_yield_tonnes_ha": round(pred_hg_ha / 10000.0, 3),
            "unit": "hg/ha",
            "yield_tier": tier,
            "tier_thresholds": {"q1": q1, "q2": q2},
            "model_type": model_info["model_type"],
            "confidence": f"{model_info['performance_metrics']['R2_score']:.2%}",
            "model_scores": {
                "r2_score": model_info["performance_metrics"]["R2_score"],
                "rmse": model_info["performance_metrics"]["RMSE"],
                "mae": model_info["performance_metrics"]["MAE"],
                "accuracy": model_info["classification_metrics"]["accuracy"],
                "precision": model_info["classification_metrics"]["precision"],
                "recall": model_info["classification_metrics"]["recall"],
                "f1_score": model_info["classification_metrics"]["f1_score"],
            },
            "inputs": {
                "Area": area,
                "Item": item,
                "Year": int(year),
                "average_rain_fall_mm_per_year": rainfall,
                "pesticides_tonnes": pesticides,
                "avg_temp": temp,
            },
            "historical_comparison": {
                "pair_available": pair_info is not None,
                "pair_avg_yield": pair_info["historical_avg_yield"] if pair_info else None,
                "pair_latest_yield": pair_info["historical_latest_yield"] if pair_info else None,
                "pair_latest_year": pair_info["latest_year"] if pair_info else None,
                "pair_records": pair_info["records"] if pair_info else 0,
                "global_crop_avg_yield": crop_stats["avg_yield"] if crop_stats else None,
                "global_crop_max_yield": crop_stats["max_yield"] if crop_stats else None,
            },
            "sensitivity": sensitivity,
            "recommendations": recommendations,
        }
    )


@app.route("/", defaults={"path": ""})
@app.route("/<path:path>")
def serve_frontend(path: str):
    if path.startswith("api/"):
        return jsonify({"error": "Endpoint not found"}), 404
    index_file = FRONTEND_DIST / "index.html"
    if not index_file.exists():
        return (
            jsonify(
                {
                    "message": "Frontend build not found. Run 'cd frontend && npm run build'.",
                    "api_health": "/health",
                }
            ),
            200,
        )
    candidate = (FRONTEND_DIST / path).resolve()
    if path and str(candidate).startswith(str(FRONTEND_DIST.resolve())) and candidate.is_file():
        return send_from_directory(FRONTEND_DIST, path)
    return send_from_directory(FRONTEND_DIST, "index.html")


if __name__ == "__main__":
    _get_state()
    port = int(os.environ.get("PORT", "8080"))
    debug = os.environ.get("FLASK_DEBUG", "false").lower() == "true"
    print(f"Serving Crop Yield AI ({_STATE['model_info']['model_type']}) on http://localhost:{port}")
    app.run(host="0.0.0.0", port=port, debug=debug)
