export interface RegressionMetrics {
  R2_score: number
  RMSE: number
  MAE: number
  MAPE: number
  within_10_pct_accuracy: number
  within_20_pct_accuracy: number
  cv_r2_mean: number
  cv_r2_std: number
}

export interface ClassMetric {
  label: string
  precision: number
  recall: number
  f1: number
  support: number
}

export interface ClassificationMetrics {
  method: string
  labels: string[]
  accuracy: number
  precision: number
  recall: number
  f1_score: number
  precision_macro: number
  recall_macro: number
  f1_macro: number
  per_class: ClassMetric[]
  confusion_matrix: number[][]
}

export interface ModelComparisonRow {
  name: string
  R2_score: number
  cv_r2_mean: number
  cv_r2_std: number
  RMSE: number
  MAE: number
  MAPE: number
  within_10_pct_accuracy: number
  within_20_pct_accuracy: number
  accuracy: number
  precision: number
  recall: number
  f1_score: number
  f1_macro: number
}

export interface FeatureImportanceItem {
  feature: string
  label: string
  importance: number
}

export interface ScatterPoint {
  actual: number
  predicted: number
  crop: string
  area: string
}

export interface DatasetSummary {
  raw_rows: number
  deduplicated_rows: number
  duplicates_removed: number
  train_rows: number
  test_rows: number
  countries: number
  crops: number
  year_min: number
  year_max: number
  years_covered: number
}

export interface ModelInfo {
  model_type: string
  dataset: string
  trained_at: string
  target: string
  target_unit: string
  feature_names: string[]
  dataset_summary: DatasetSummary
  performance_metrics: RegressionMetrics
  classification_metrics: ClassificationMetrics
  tier_thresholds: Record<string, [number, number]>
  model_comparison: ModelComparisonRow[]
  feature_importance: FeatureImportanceItem[]
  scatter_sample: ScatterPoint[]
  previous_artifact_note: string
}

export interface FeatureRange {
  min: number
  max: number
  median: number
}

export interface PairDefaults {
  rainfall: number
  pesticides: number
  temp: number
  historical_avg_yield: number
  historical_latest_yield: number
  latest_year: number
  records: number
}

export interface MetadataResponse {
  countries: string[]
  crops: string[]
  area_crops: Record<string, string[]>
  feature_ranges: {
    Year: FeatureRange
    average_rain_fall_mm_per_year: FeatureRange
    pesticides_tonnes: FeatureRange
    avg_temp: FeatureRange
  }
  pair_defaults: Record<string, PairDefaults>
  tier_thresholds: Record<string, [number, number]>
  model_type: string
  dataset_summary: DatasetSummary
}

export interface CropSummary {
  crop: string
  avg_yield: number
  median_yield: number
  min_yield: number
  max_yield: number
  avg_rainfall: number
  avg_pesticides: number
  avg_temp: number
  records: number
  countries: number
  tiers: { q1: number; q2: number }
}

export interface YearlyTrendPoint {
  year: number
  avg_yield: number
  median_yield: number
  avg_rainfall: number
  avg_temp: number
  records: number
}

export interface RegionSummary {
  area: string
  avg_yield: number
  avg_rainfall: number
  avg_temp: number
  avg_pesticides: number
  crops: number
  records: number
}

export interface InsightsResponse {
  crop_summary: CropSummary[]
  yearly_trend: YearlyTrendPoint[]
  top_regions: RegionSummary[]
  dataset_summary: DatasetSummary
}

export interface SensitivityItem {
  factor: string
  scenario: string
  predicted_hg_ha: number
  delta_hg_ha: number
  delta_pct: number
}

export interface RecommendationItem {
  title: string
  detail: string
  impact: string
}

export interface PredictResponse {
  predicted_yield: number
  predicted_yield_tonnes_ha: number
  unit: string
  yield_tier: 'Low' | 'Medium' | 'High'
  tier_thresholds: { q1: number; q2: number }
  model_type: string
  confidence: string
  model_scores: {
    r2_score: number
    rmse: number
    mae: number
    accuracy: number
    precision: number
    recall: number
    f1_score: number
  }
  inputs: {
    Area: string
    Item: string
    Year: number
    average_rain_fall_mm_per_year: number
    pesticides_tonnes: number
    avg_temp: number
  }
  historical_comparison: {
    pair_available: boolean
    pair_avg_yield: number | null
    pair_latest_yield: number | null
    pair_latest_year: number | null
    pair_records: number
    global_crop_avg_yield: number | null
    global_crop_max_yield: number | null
  }
  sensitivity: SensitivityItem[]
  recommendations: RecommendationItem[]
}

export interface HealthResponse {
  status: string
  model_type: string
  r2_score: number
  accuracy: number
  f1_score: number
  frontend_built: boolean
}
