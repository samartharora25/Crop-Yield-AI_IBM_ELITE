# Crop Yield AI

An end-to-end machine learning web application for predicting global crop yields (`hg/ha`) from historical FAO climate, pesticide, and regional harvest records. Built with a Python/Flask inference backend and a React 19 + TypeScript + Tailwind CSS v4 + Motion frontend.

## Overview

The original Colab notebook export accidentally loaded `pesticides.csv` (`csv_files[0]`) instead of `yield_df.csv`, and `app.py` contained an unexecutable generator snippet. This repository now provides:

- **`train_model.py`** — Clean, reproducible training and evaluation pipeline on deduplicated `yield_df.csv`.
- **`api/index.py`** — Flask REST API serving live yield predictions, sensitivity analysis, dataset insights, model diagnostics (runs as a Vercel serverless function in production, and serves `frontend/dist` locally).
- **`vercel.json`** — Unified Vercel deployment config (static Vite CDN build + Python serverless API, no Services beta needed).
- **`frontend/`** — React 19 + TypeScript + Tailwind CSS v4 + Motion (`motion/react`) interface with `Barlow` and `Instrument Serif` typography, custom leaf favicon, animated stats section, live predictor, full ML diagnostics dashboard, and dataset explorer.

---

## Dataset Summary (`yield_df.csv`)

| Property | Value |
| --- | --- |
| **Source** | FAO / Kaggle Crop Yield Prediction Dataset (`yield_df.csv`) |
| **Raw rows** | `28,242` |
| **Deduplicated rows** | `25,932` (`2,310` exact duplicates removed) |
| **Train / Test split** | `20,745` train (80%) / `5,187` test (20%), stratified by `Item`, `random_state=42` |
| **Countries / Regions (`Area`)** | `101` |
| **Crops (`Item`)** | `10` |
| **Time span (`Year`)** | `1990–2013` (`23` distinct years covered) |
| **Target variable** | `hg/ha_yield` (hectograms per hectare; `10,000 hg/ha = 1 tonne/ha`) |

### Feature Ranges
| Feature | Type | Min | Median | Max |
| --- | --- | ---: | ---: | ---: |
| `Area` | Categorical (LabelEncoded) | — | — | `101` regions |
| `Item` | Categorical (LabelEncoded) | — | — | `10` crops |
| `Year` | Numeric | `1990` | `2001` | `2013` |
| `average_rain_fall_mm_per_year` | Numeric (`mm/yr`) | `51.0` | `1,083.0` | `3,240.0` |
| `pesticides_tonnes` | Numeric (`tonnes`) | `0.04` | `15,373.0` | `367,778.0` |
| `avg_temp` | Numeric (`°C`) | `1.30` | `21.42` | `30.65` |

Features are scaled with `StandardScaler` fitted strictly on the training split.

---

## Selected Model & Hyperparameters

- **Winning Model:** `ExtraTreesRegressor` (`n_estimators=100`, `max_depth=None`, `min_samples_leaf=1`, `random_state=42`)
- **Selection Criterion:** Highest holdout `R²` across the 5-model benchmark (also achieved the best `RMSE`, `MAE`, `MAPE`, `±10%`/`±20%` tolerance accuracy, `5-Fold CV R²`, `Accuracy`, `Precision`, `Recall`, and `F1 Score`)
- **Artifact Size:** `40.40 MB` (`joblib` compressed)

### 1. Regression Metrics (`hg/ha_yield`)
| Metric | Value |
| --- | ---: |
| **R² Score (Test)** | `0.9892` (`98.92%`) |
| **5-Fold Cross-Val R²** | `0.9878` ± `0.0009` (`98.78% ± 0.09%`) |
| **RMSE** | `8,812.94 hg/ha` (`0.881 tonnes/ha`) |
| **MAE** | `3,388.46 hg/ha` (`0.339 tonnes/ha`) |
| **MAPE** | `8.40%` |
| **Within ±10% Error** | `80.59%` |
| **Within ±20% Error** | `90.73%` |

### 2. Yield-Tier Classification Metrics
Because crop yield prediction is a continuous regression task, classification metrics are derived transparently by binning actual and predicted values into **per-crop tertiles (`Low` / `Medium` / `High`)**, with tertile thresholds fitted **strictly on the training split** to prevent data leakage.

| Metric | Weighted Average | Macro Average |
| --- | ---: | ---: |
| **Accuracy** | `92.87%` | `92.87%` |
| **Precision** | `92.93%` | `92.98%` |
| **Recall** | `92.87%` | `92.89%` |
| **F1 Score** | `92.89%` | `92.92%` |

#### Per-Class Breakdown (`n = 5,187` test rows)
| Tier | Precision | Recall | F1 Score | Support |
| --- | ---: | ---: | ---: | ---: |
| **Low** | `95.13%` | `92.35%` | `93.72%` | `1,713` |
| **Medium** | `88.50%` | `91.16%` | `89.81%` | `1,764` |
| **High** | `95.31%` | `95.15%` | `95.23%` | `1,710` |

#### Confusion Matrix (Actual rows × Predicted columns)
| Actual \ Predicted | Low | Medium | High | Row Accuracy |
| --- | ---: | ---: | ---: | ---: |
| **Low** | **`1,582`** (`92.4%`) | `129` (`7.5%`) | `2` (`0.1%`) | `92.4%` |
| **Medium** | `78` (`4.4%`) | **`1,608`** (`91.2%`) | `78` (`4.4%`) | `91.2%` |
| **High** | `3` (`0.2%`) | `80` (`4.7%`) | **`1,627`** (`95.1%`) | `95.1%` |

Only **5** out of **5,187** test samples (`0.10%`) were misclassified between **Low** and **High**.

### 3. Normalized Feature Importances (`Extra Trees`)
| Rank | Feature | Display Label | Importance |
| ---: | --- | --- | ---: |
| 1 | `Item` | Crop Type | `61.37%` |
| 2 | `average_rain_fall_mm_per_year` | Annual Rainfall (`mm/yr`) | `10.35%` |
| 3 | `Area` | Country / Region | `9.42%` |
| 4 | `pesticides_tonnes` | Pesticides (`tonnes`) | `8.14%` |
| 5 | `avg_temp` | Avg Temperature (`°C`) | `7.63%` |
| 6 | `Year` | Harvest Year | `3.09%` |

---

## 5-Model Benchmark Comparison

All 5 models were trained and evaluated on the exact same deduplicated 80/20 crop-stratified split (`random_state=42`) with 5-fold cross-validation on the training split.

| Model | R² (Test) | 5-Fold CV R² | RMSE (`hg/ha`) | MAE (`hg/ha`) | MAPE | ±10% Acc | ±20% Acc | Tier Accuracy | Precision (W) | Recall (W) | F1 (W) | F1 (Macro) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| **Extra Trees** *(Active)* | **`0.9892`** | **`0.9878 ± 0.0009`** | **`8,812.94`** | **`3,388.46`** | **`8.40%`** | **`80.59%`** | **`90.73%`** | **`92.87%`** | **`92.93%`** | **`92.87%`** | **`92.89%`** | **`92.92%`** |
| Random Forest | `0.9843` | `0.9816 ± 0.0015` | `10,599.74` | `4,149.35` | `12.24%` | `78.45%` | `89.22%` | `91.84%` | `92.02%` | `91.84%` | `91.89%` | `91.92%` |
| HistGradientBoosting | `0.9750` | `0.9737 ± 0.0016` | `13,393.82` | `7,358.45` | `21.33%` | `53.13%` | `73.99%` | `81.45%` | `81.98%` | `81.45%` | `81.58%` | `81.65%` |
| Decision Tree | `0.9653` | `0.9703 ± 0.0027` | `15,785.62` | `5,058.02` | `11.17%` | `76.75%` | `86.89%` | `90.96%` | `91.06%` | `90.96%` | `90.99%` | `91.02%` |
| Gradient Boosting | `0.9058` | `0.9069 ± 0.0036` | `26,007.17` | `16,504.00` | `51.24%` | `27.41%` | `46.85%` | `65.24%` | `65.85%` | `65.24%` | `65.31%` | `65.42%` |

---

## Per-Crop Benchmarks & Tier Thresholds

| Crop | Records | Countries | Avg Yield (`hg/ha`) | Median Yield | Min–Max Yield | Low ≤ (`q1`) | Medium ≤ (`q2`) | Avg Rain (`mm`) | Avg Temp (`°C`) | Avg Pesticides (`t`) |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| **Potatoes** | `3,956` | `95` | `198,665.7` | `180,322.5` | `8,406–501,412` | `152,748` | `224,367` | `1,051.5` | `18.82` | `30,231.4` |
| **Cassava** | `1,889` | `41` | `145,649.7` | `125,305.0` | `11,778–385,818` | `100,000` | `146,398` | `1,499.6` | `24.29` | `40,346.3` |
| **Sweet potatoes** | `2,593` | `53` | `119,656.5` | `99,940.0` | `8,799–400,000` | `85,962` | `123,289` | `1,239.7` | `22.18` | `37,317.6` |
| **Yams** | `774` | `21` | `112,105.6` | `92,593.0` | `11,475–250,000` | `91,353` | `111,590` | `1,629.7` | `23.19` | `64,664.8` |
| **Plantains and others** | `556` | `21` | `106,041.3` | `89,860.5` | `21,350–418,505` | `71,621` | `111,141` | `1,853.9` | `24.24` | `7,931.0` |
| **Rice, paddy** | `3,091` | `68` | `41,296.0` | `36,408.0` | `2,034–103,895` | `29,805` | `45,739` | `1,188.6` | `21.18` | `34,914.0` |
| **Maize** | `3,824` | `92` | `37,139.3` | `25,557.0` | `849–207,556` | `19,433` | `40,792` | `1,092.8` | `19.75` | `30,802.2` |
| **Wheat** | `3,539` | `82` | `30,125.7` | `25,296.0` | `1,706–99,387` | `20,774` | `30,016` | `939.0` | `17.85` | `33,585.0` |
| **Sorghum** | `2,770` | `67` | `19,099.8` | `13,548.0` | `578–206,000` | `8,803` | `21,697` | `1,008.5` | `21.29` | `34,746.0` |
| **Soybeans** | `2,940` | `58` | `16,992.2` | `16,006.0` | `50–41,609` | `12,023` | `20,000` | `1,112.6` | `19.44` | `38,822.0` |

### Top 12 Producing Regions (≥50 observations)
| Rank | Region | Avg Yield (`hg/ha`) | Avg Rain (`mm`) | Avg Temp (`°C`) | Avg Pesticides (`t`) | Crops | Records |
| ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | United Kingdom | `240,956.5` | `1,220.0` | `9.53` | `28,159.4` | `2` | `184` |
| 2 | Denmark | `214,033.0` | `703.0` | `8.98` | `3,909.8` | `3` | `50` |
| 3 | Netherlands | `204,151.2` | `778.0` | `10.18` | `10,430.4` | `3` | `69` |
| 4 | New Zealand | `191,931.8` | `1,732.0` | `13.20` | `4,068.5` | `4` | `92` |
| 5 | Switzerland | `144,960.3` | `1,537.0` | `7.91` | `1,824.9` | `4` | `92` |
| 6 | Germany | `143,631.3` | `700.0` | `8.39` | `35,217.1` | `4` | `270` |
| 7 | Japan | `128,729.8` | `1,668.0` | `15.27` | `70,315.6` | `7` | `784` |
| 8 | Mauritius | `125,586.3` | `2,041.0` | `24.22` | `647.8` | `5` | `101` |
| 9 | Jamaica | `122,347.9` | `2,051.0` | `27.34` | `1,071.8` | `7` | `161` |
| 10 | France | `114,424.8` | `867.0` | `11.39` | `85,238.4` | `6` | `138` |
| 11 | Egypt | `114,375.3` | `51.0` | `21.64` | `7,594.5` | `7` | `322` |
| 12 | Austria | `113,044.4` | `1,110.0` | `9.12` | `3,587.8` | `5` | `96` |

---

## Project Structure

```text
Crop-Yield-AI_IBM_ELITE/
├── api/
│   └── index.py                  # Flask API (Vercel serverless function + local server)
├── vercel.json                   # Vercel CDN + Python serverless routing config
├── train_model.py                # Reproducible training & evaluation pipeline
├── requirements.txt              # Runtime dependencies (pinned to match .pkl ABI, no pandas)
├── requirements-train.txt        # Training dependencies (adds pandas)
├── crop_yield_predictor.pkl      # Trained Extra Trees model (40.40 MB)
├── feature_scaler.pkl            # Fitted StandardScaler
├── label_encoders.pkl            # Fitted LabelEncoders (Area, Item)
├── model_info.json               # Metrics, comparison, scatter sample & thresholds
├── dataset_insights.json         # Precomputed trends, benchmarks & pair defaults
├── yield_df.csv                  # Main training dataset (plus raw FAO CSVs)
├── Crop_Yield_Prediction_IBM_ELITE.ipynb
└── frontend/                     # React 19 + Tailwind CSS v4 + Motion + Vite
    ├── index.html
    ├── package.json
    ├── vite.config.ts
    ├── public/                   # Favicons & Apple touch icon
    └── src/
        ├── App.tsx
        ├── index.css
        ├── types.ts
        └── components/
            ├── Navbar.tsx
            ├── HeroSection.tsx
            ├── StatsSection.tsx
            ├── AnimatedCounter.tsx
            ├── Typewriter.tsx
            ├── PredictorSection.tsx
            ├── MetricsSection.tsx
            ├── InsightsSection.tsx
            └── Footer.tsx
```

---

## Quick Start

### 1. Python Backend & Model
```bash
pip install -r requirements.txt
# Optional: retrain all 5 models and regenerate artifacts & metrics
pip install -r requirements-train.txt
python train_model.py
```

### 2. Build Frontend
```bash
cd frontend
npm install
npm run build
cd ..
```

### 3. Run Locally
```bash
python api/index.py
```
Open **http://localhost:8080** in your browser.

For frontend development with hot reload, run `python api/index.py` in one terminal and `cd frontend && npm run dev` in another (Vite proxies `/api`, `/predict`, and `/health` to `http://127.0.0.1:8080`).

### 4. Deploy on Vercel
Import the repository directly in Vercel with default root directory (`.`) — [vercel.json](vercel.json) automatically builds `frontend/dist` on Vercel's CDN and deploys `api/index.py` as a Python serverless function (with pinned runtime dependencies and `pandas` removed for a leaner bundle).

## API Endpoints

- `GET /health` — Server status and active model summary
- `GET /api/metadata` — Countries, crops, historical pair defaults, and feature ranges
- `GET /api/metrics` — Full regression, classification, confusion matrix, feature importance, scatter sample, and benchmark metrics
- `GET /api/insights` — Yearly trends (`1990–2013`), crop summaries, and top producing regions
- `POST /api/predict` (alias `POST /predict`) — Predict crop yield (`hg/ha` & `tonnes/ha`), yield tier, live sensitivity shifts (`±15%` rainfall, `±1.5°C` temp, `±20%` pesticides), and data-backed agronomic insights

## Author

- **Samarth Arora** — [@samartharora25](https://github.com/samartharora25)

## Repository

https://github.com/samartharora25/Crop-Yield-AI_IBM_ELITE.git
