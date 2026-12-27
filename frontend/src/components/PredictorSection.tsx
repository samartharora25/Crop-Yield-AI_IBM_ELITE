import { useEffect, useMemo, useState } from 'react'
import {
  Activity,
  AlertCircle,
  ArrowDownRight,
  ArrowUpRight,
  CloudRain,
  FlaskConical,
  Loader2,
  MapPin,
  Sprout,
  Thermometer,
} from 'lucide-react'
import { motion } from 'motion/react'
import type { MetadataResponse, PredictResponse } from '../types'

interface PredictorSectionProps {
  metadata: MetadataResponse | null
}

const PRESETS = [
  { label: 'India • Rice', area: 'India', item: 'Rice, paddy' },
  { label: 'Brazil • Soybeans', area: 'Brazil', item: 'Soybeans' },
  { label: 'France • Wheat', area: 'France', item: 'Wheat' },
  { label: 'Netherlands • Potatoes', area: 'Netherlands', item: 'Potatoes' },
  { label: 'Mexico • Maize', area: 'Mexico', item: 'Maize' },
]

function tierStyles(tier: 'Low' | 'Medium' | 'High') {
  if (tier === 'High') {
    return 'border-emerald-400/35 bg-emerald-400/10 text-emerald-300'
  }
  if (tier === 'Medium') {
    return 'border-amber-400/35 bg-amber-400/10 text-amber-200'
  }
  return 'border-rose-400/35 bg-rose-400/10 text-rose-300'
}

export function PredictorSection({ metadata }: PredictorSectionProps) {
  const [area, setArea] = useState('India')
  const [item, setItem] = useState('Rice, paddy')
  const [year, setYear] = useState(2013)
  const [rainfall, setRainfall] = useState(1083)
  const [pesticides, setPesticides] = useState(40000)
  const [temp, setTemp] = useState(24.5)

  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [result, setResult] = useState<PredictResponse | null>(null)
  const [hasAutoPredicted, setHasAutoPredicted] = useState(false)

  const availablePresets = useMemo(() => {
    if (!metadata) return []
    return PRESETS.filter(
      (p) => metadata.countries.includes(p.area) && metadata.crops.includes(p.item),
    )
  }, [metadata])

  const historicalCropsForArea = useMemo(() => {
    if (!metadata) return []
    return metadata.area_crops[area] ?? metadata.crops
  }, [metadata, area])

  const otherCrops = useMemo(() => {
    if (!metadata) return []
    const set = new Set(historicalCropsForArea)
    return metadata.crops.filter((c) => !set.has(c))
  }, [metadata, historicalCropsForArea])

  const pairInfo = useMemo(() => {
    if (!metadata) return null
    return metadata.pair_defaults[`${area}||${item}`] ?? null
  }, [metadata, area, item])

  function applyPairDefaults(nextArea: string, nextItem: string, meta: MetadataResponse) {
    const key = `${nextArea}||${nextItem}`
    const defaults = meta.pair_defaults[key]
    if (defaults) {
      setRainfall(Math.round(defaults.rainfall))
      setPesticides(Math.round(defaults.pesticides))
      setTemp(Number(defaults.temp.toFixed(1)))
      setYear(defaults.latest_year)
    } else {
      setRainfall(Math.round(meta.feature_ranges.average_rain_fall_mm_per_year.median))
      setPesticides(Math.round(meta.feature_ranges.pesticides_tonnes.median))
      setTemp(Number(meta.feature_ranges.avg_temp.median.toFixed(1)))
      setYear(meta.feature_ranges.Year.max)
    }
  }

  async function runPrediction(payload: {
    Area: string
    Item: string
    Year: number
    average_rain_fall_mm_per_year: number
    pesticides_tonnes: number
    avg_temp: number
  }) {
    setLoading(true)
    setError(null)
    try {
      const res = await fetch('/api/predict', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      })
      const data = await res.json()
      if (!res.ok) {
        throw new Error(data.error || 'Prediction request failed.')
      }
      setResult(data as PredictResponse)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach prediction server.')
    } finally {
      setLoading(false)
    }
  }

  // Initialize with valid default pair & auto-run first prediction
  useEffect(() => {
    if (!metadata || hasAutoPredicted) return
    const startArea = metadata.countries.includes('India') ? 'India' : metadata.countries[0]
    const areaCrops = metadata.area_crops[startArea] ?? metadata.crops
    const startItem = areaCrops.includes('Rice, paddy') ? 'Rice, paddy' : areaCrops[0]
    setArea(startArea)
    setItem(startItem)
    const defaults = metadata.pair_defaults[`${startArea}||${startItem}`]
    const startYear = defaults ? defaults.latest_year : metadata.feature_ranges.Year.max
    const startRain = defaults
      ? Math.round(defaults.rainfall)
      : Math.round(metadata.feature_ranges.average_rain_fall_mm_per_year.median)
    const startPest = defaults
      ? Math.round(defaults.pesticides)
      : Math.round(metadata.feature_ranges.pesticides_tonnes.median)
    const startTemp = defaults
      ? Number(defaults.temp.toFixed(1))
      : Number(metadata.feature_ranges.avg_temp.median.toFixed(1))

    setYear(startYear)
    setRainfall(startRain)
    setPesticides(startPest)
    setTemp(startTemp)
    setHasAutoPredicted(true)

    void runPrediction({
      Area: startArea,
      Item: startItem,
      Year: startYear,
      average_rain_fall_mm_per_year: startRain,
      pesticides_tonnes: startPest,
      avg_temp: startTemp,
    })
  }, [metadata, hasAutoPredicted])

  function handleAreaChange(nextArea: string) {
    setArea(nextArea)
    if (!metadata) return
    const cropsForNext = metadata.area_crops[nextArea] ?? metadata.crops
    const nextItem = cropsForNext.includes(item) ? item : cropsForNext[0]
    setItem(nextItem)
    applyPairDefaults(nextArea, nextItem, metadata)
  }

  function handleItemChange(nextItem: string) {
    setItem(nextItem)
    if (!metadata) return
    applyPairDefaults(area, nextItem, metadata)
  }

  function handlePreset(pArea: string, pItem: string) {
    if (!metadata) return
    setArea(pArea)
    setItem(pItem)
    const defaults = metadata.pair_defaults[`${pArea}||${pItem}`]
    const nextYear = defaults ? defaults.latest_year : metadata.feature_ranges.Year.max
    const nextRain = defaults
      ? Math.round(defaults.rainfall)
      : Math.round(metadata.feature_ranges.average_rain_fall_mm_per_year.median)
    const nextPest = defaults
      ? Math.round(defaults.pesticides)
      : Math.round(metadata.feature_ranges.pesticides_tonnes.median)
    const nextTemp = defaults
      ? Number(defaults.temp.toFixed(1))
      : Number(metadata.feature_ranges.avg_temp.median.toFixed(1))

    setYear(nextYear)
    setRainfall(nextRain)
    setPesticides(nextPest)
    setTemp(nextTemp)
    void runPrediction({
      Area: pArea,
      Item: pItem,
      Year: nextYear,
      average_rain_fall_mm_per_year: nextRain,
      pesticides_tonnes: nextPest,
      avg_temp: nextTemp,
    })
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    void runPrediction({
      Area: area,
      Item: item,
      Year: year,
      average_rain_fall_mm_per_year: rainfall,
      pesticides_tonnes: pesticides,
      avg_temp: temp,
    })
  }

  // Ruler progress indicator relative to crop thresholds
  const rulerPercent = useMemo(() => {
    if (!result) return 50
    const { q2 } = result.tier_thresholds
    const upper = Math.max(q2 * 1.45, result.predicted_yield * 1.05, 1)
    return Math.max(3, Math.min(97, (result.predicted_yield / upper) * 100))
  }, [result])

  const q1Percent = useMemo(() => {
    if (!result) return 33
    const upper = Math.max(result.tier_thresholds.q2 * 1.45, result.predicted_yield * 1.05, 1)
    return Math.max(8, Math.min(80, (result.tier_thresholds.q1 / upper) * 100))
  }, [result])

  const q2Percent = useMemo(() => {
    if (!result) return 66
    const upper = Math.max(result.tier_thresholds.q2 * 1.45, result.predicted_yield * 1.05, 1)
    return Math.max(q1Percent + 8, Math.min(92, (result.tier_thresholds.q2 / upper) * 100))
  }, [result, q1Percent])

  return (
    <section
      id="predict"
      className="bg-black text-white py-16 md:py-28 px-6 md:px-12 lg:px-[120px] w-full border-t border-white/10"
    >
      <div className="w-full max-w-[1440px] mx-auto">
        {/* Header */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-80px' }}
          transition={{ duration: 0.55 }}
          className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-12"
        >
          <div>
            <div className="text-[11px] uppercase tracking-[0.18em] text-white/40 mb-3">
              Live Inference Engine
            </div>
            <h2 className="text-[clamp(1.8rem,4vw,3.5rem)] font-medium tracking-tight leading-[1.08]">
              Interactive Yield{' '}
              <span className="font-dm-serif italic font-normal">Predictor</span>
            </h2>
          </div>
          <p className="text-sm md:text-base text-white/45 font-light max-w-md leading-relaxed">
            Adjust regional climate, crop selection, and pesticide inputs to query the live trained
            model and simulate sensitivity shifts in real time.
          </p>
        </motion.div>

        {/* Presets */}
        {availablePresets.length > 0 && (
          <div className="flex flex-wrap items-center gap-2 mb-8">
            <span className="text-[11px] uppercase tracking-[0.14em] text-white/35 mr-2">
              Quick Presets:
            </span>
            {availablePresets.map((p) => {
              const active = p.area === area && p.item === item
              return (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => handlePreset(p.area, p.item)}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-medium border transition-colors cursor-pointer ${
                    active
                      ? 'bg-white text-black border-white'
                      : 'bg-white/[0.03] text-white/70 border-white/12 hover:border-white/35 hover:text-white'
                  }`}
                >
                  {p.label}
                </button>
              )
            })}
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Input Form */}
          <form
            onSubmit={handleSubmit}
            className="lg:col-span-5 rounded-2xl border border-white/10 bg-white/[0.025] p-6 md:p-8 flex flex-col gap-6"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="flex flex-col gap-2">
                <span className="flex items-center gap-1.5 text-[11px] uppercase tracking-[0.14em] text-white/50">
                  <MapPin className="w-3.5 h-3.5" />
                  Country / Region
                </span>
                <select
                  id="input-area"
                  name="Area"
                  value={area}
                  onChange={(e) => handleAreaChange(e.target.value)}
                  disabled={!metadata}
                  className="w-full rounded-xl border border-white/15 bg-black px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-white/50 transition-colors"
                >
                  {(metadata?.countries ?? ['India']).map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex flex-col gap-2">
                <span className="flex items-center gap-1.5 text-[11px] uppercase tracking-[0.14em] text-white/50">
                  <Sprout className="w-3.5 h-3.5" />
                  Crop Type
                </span>
                <select
                  id="input-item"
                  name="Item"
                  value={item}
                  onChange={(e) => handleItemChange(e.target.value)}
                  disabled={!metadata}
                  className="w-full rounded-xl border border-white/15 bg-black px-3.5 py-2.5 text-sm text-white focus:outline-none focus:border-white/50 transition-colors"
                >
                  {historicalCropsForArea.length > 0 && (
                    <optgroup label="Recorded in region">
                      {historicalCropsForArea.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </optgroup>
                  )}
                  {otherCrops.length > 0 && (
                    <optgroup label="Other crops">
                      {otherCrops.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </optgroup>
                  )}
                </select>
              </label>
            </div>

            {pairInfo && (
              <div className="text-xs text-white/45 border border-white/8 bg-white/[0.02] rounded-xl px-3.5 py-2.5">
                Autofilled historical medians for <span className="text-white/80">{area}</span> •{' '}
                <span className="text-white/80">{item}</span> ({pairInfo.records} records, latest{' '}
                {pairInfo.latest_year}).
              </div>
            )}

            {/* Harvest Year */}
            <div className="flex flex-col gap-2.5">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="input-year" className="uppercase tracking-[0.14em] text-white/50">
                  Harvest Year
                </label>
                <span className="font-mono text-white">{year}</span>
              </div>
              <input
                id="input-year"
                name="Year"
                type="range"
                min={1990}
                max={2035}
                step={1}
                value={year}
                onChange={(e) => setYear(Number(e.target.value))}
                className="editorial-range"
              />
              <div className="flex justify-between text-[10px] text-white/30 font-mono">
                <span>1990</span>
                <span>2013 (dataset max)</span>
                <span>2035</span>
              </div>
            </div>

            {/* Rainfall */}
            <div className="flex flex-col gap-2.5">
              <div className="flex items-center justify-between text-xs">
                <label
                  htmlFor="input-rain-num"
                  className="flex items-center gap-1.5 uppercase tracking-[0.14em] text-white/50"
                >
                  <CloudRain className="w-3.5 h-3.5" />
                  Annual Rainfall (mm/yr)
                </label>
                <input
                  id="input-rain-num"
                  name="average_rain_fall_mm_per_year"
                  type="number"
                  min={0}
                  max={5000}
                  step="any"
                  value={rainfall}
                  onChange={(e) => setRainfall(Math.max(0, Number(e.target.value)))}
                  className="w-24 text-right rounded-lg border border-white/15 bg-black px-2 py-1 text-xs font-mono text-white focus:outline-none focus:border-white/50"
                />
              </div>
              <input
                id="input-rain"
                aria-label="Annual rainfall slider"
                type="range"
                min={50}
                max={3500}
                step={1}
                value={Math.min(3500, rainfall)}
                onChange={(e) => setRainfall(Number(e.target.value))}
                className="editorial-range"
              />
            </div>

            {/* Temperature */}
            <div className="flex flex-col gap-2.5">
              <div className="flex items-center justify-between text-xs">
                <label
                  htmlFor="input-temp-num"
                  className="flex items-center gap-1.5 uppercase tracking-[0.14em] text-white/50"
                >
                  <Thermometer className="w-3.5 h-3.5" />
                  Avg Temperature (°C)
                </label>
                <input
                  id="input-temp-num"
                  name="avg_temp"
                  type="number"
                  min={-10}
                  max={45}
                  step="any"
                  value={temp}
                  onChange={(e) => setTemp(Number(e.target.value))}
                  className="w-24 text-right rounded-lg border border-white/15 bg-black px-2 py-1 text-xs font-mono text-white focus:outline-none focus:border-white/50"
                />
              </div>
              <input
                id="input-temp"
                aria-label="Average temperature slider"
                type="range"
                min={0}
                max={35}
                step={0.1}
                value={Math.max(0, Math.min(35, temp))}
                onChange={(e) => setTemp(Number(e.target.value))}
                className="editorial-range"
              />
            </div>

            {/* Pesticides */}
            <div className="flex flex-col gap-2.5">
              <div className="flex items-center justify-between text-xs">
                <label
                  htmlFor="input-pest-num"
                  className="flex items-center gap-1.5 uppercase tracking-[0.14em] text-white/50"
                >
                  <FlaskConical className="w-3.5 h-3.5" />
                  Pesticides (tonnes)
                </label>
                <input
                  id="input-pest-num"
                  name="pesticides_tonnes"
                  type="number"
                  min={0}
                  max={500000}
                  step="any"
                  value={pesticides}
                  onChange={(e) => setPesticides(Math.max(0, Number(e.target.value)))}
                  className="w-24 text-right rounded-lg border border-white/15 bg-black px-2 py-1 text-xs font-mono text-white focus:outline-none focus:border-white/50"
                />
              </div>
              <input
                id="input-pest"
                aria-label="Pesticides slider"
                type="range"
                min={0}
                max={150000}
                step={1}
                value={Math.min(150000, pesticides)}
                onChange={(e) => setPesticides(Number(e.target.value))}
                className="editorial-range"
              />
            </div>

            {error && (
              <div className="flex items-start gap-2 rounded-xl border border-rose-400/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={loading || !metadata}
              className="mt-1 inline-flex items-center justify-center gap-2 rounded-full bg-white text-black py-3.5 px-6 text-sm font-semibold tracking-wide hover:bg-white/85 disabled:opacity-50 transition-colors cursor-pointer"
            >
              {loading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Running Prediction...
                </>
              ) : (
                <>
                  <Activity className="w-4 h-4" />
                  Predict Crop Yield
                </>
              )}
            </button>
          </form>

          {/* Prediction Result Panel */}
          <div className="lg:col-span-7 flex flex-col gap-6">
            <div className="rounded-2xl border border-white/10 bg-white/[0.025] p-6 md:p-8">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="text-[11px] uppercase tracking-[0.16em] text-white/40 mb-2">
                    {result ? `${result.inputs.Area} • ${result.inputs.Item} (${result.inputs.Year})` : 'Forecast Output'}
                  </div>
                  <div className="flex items-baseline gap-3">
                    <span className="text-5xl md:text-7xl font-dm-serif tracking-tight leading-none">
                      {result ? result.predicted_yield.toLocaleString(undefined, { maximumFractionDigits: 0 }) : '—'}
                    </span>
                    <span className="text-sm text-white/45 font-light">hg/ha</span>
                  </div>
                  <div className="mt-2 text-sm text-white/55">
                    {result ? (
                      <>
                        Equivalent to{' '}
                        <span className="text-white font-medium">
                          {result.predicted_yield_tonnes_ha.toFixed(2)} tonnes/hectare
                        </span>{' '}
                        • {result.model_type}
                      </>
                    ) : (
                      'Submitting initial scenario to model API...'
                    )}
                  </div>
                </div>

                {result && (
                  <span
                    className={`inline-flex items-center px-3.5 py-1.5 rounded-full border text-xs font-semibold uppercase tracking-wider ${tierStyles(result.yield_tier)}`}
                  >
                    {result.yield_tier} Yield Tier
                  </span>
                )}
              </div>

              {/* Tier Ruler */}
              {result && (
                <div className="mt-8">
                  <div className="relative h-2 rounded-full bg-white/10 overflow-hidden">
                    <div
                      className="absolute inset-y-0 left-0 bg-rose-400/40"
                      style={{ width: `${q1Percent}%` }}
                    />
                    <div
                      className="absolute inset-y-0 bg-amber-300/40"
                      style={{ left: `${q1Percent}%`, width: `${q2Percent - q1Percent}%` }}
                    />
                    <div
                      className="absolute inset-y-0 right-0 bg-emerald-400/45"
                      style={{ left: `${q2Percent}%` }}
                    />
                  </div>
                  <div className="relative h-4 mt-1">
                    <div
                      className="absolute top-0 -translate-x-1/2 flex flex-col items-center"
                      style={{ left: `${rulerPercent}%` }}
                    >
                      <span className="w-2.5 h-2.5 rounded-full bg-white border-2 border-black shadow" />
                    </div>
                  </div>
                  <div className="flex justify-between text-[10px] text-white/40 uppercase tracking-wider">
                    <span>Low ≤ {Math.round(result.tier_thresholds.q1).toLocaleString()}</span>
                    <span>
                      Medium ≤ {Math.round(result.tier_thresholds.q2).toLocaleString()}
                    </span>
                    <span>High &gt; {Math.round(result.tier_thresholds.q2).toLocaleString()}</span>
                  </div>
                </div>
              )}

              {/* Historical Comparison */}
              {result && (
                <div className="mt-8 pt-6 border-t border-white/10 grid grid-cols-1 sm:grid-cols-3 gap-5">
                  <div>
                    <div className="text-[10px] uppercase tracking-[0.14em] text-white/40 mb-1">
                      Regional Pair Avg
                    </div>
                    <div className="text-xl font-medium">
                      {result.historical_comparison.pair_avg_yield != null
                        ? `${Math.round(result.historical_comparison.pair_avg_yield).toLocaleString()} hg/ha`
                        : 'No direct history'}
                    </div>
                    {result.historical_comparison.pair_avg_yield != null && (
                      <div className="text-xs text-white/45 mt-0.5">
                        {(() => {
                          const diff =
                            ((result.predicted_yield - result.historical_comparison.pair_avg_yield) /
                              result.historical_comparison.pair_avg_yield) *
                            100
                          return `${diff >= 0 ? '+' : ''}${diff.toFixed(1)}% vs historical mean`
                        })()}
                      </div>
                    )}
                  </div>

                  <div>
                    <div className="text-[10px] uppercase tracking-[0.14em] text-white/40 mb-1">
                      Global {result.inputs.Item} Avg
                    </div>
                    <div className="text-xl font-medium">
                      {result.historical_comparison.global_crop_avg_yield != null
                        ? `${Math.round(result.historical_comparison.global_crop_avg_yield).toLocaleString()} hg/ha`
                        : '—'}
                    </div>
                    <div className="text-xs text-white/45 mt-0.5">
                      Peak recorded:{' '}
                      {result.historical_comparison.global_crop_max_yield != null
                        ? Math.round(result.historical_comparison.global_crop_max_yield).toLocaleString()
                        : '—'}
                    </div>
                  </div>

                  <div>
                    <div className="text-[10px] uppercase tracking-[0.14em] text-white/40 mb-1">
                      Model Confidence
                    </div>
                    <div className="text-xl font-medium">
                      {(result.model_scores.r2_score * 100).toFixed(2)}% R²
                    </div>
                    <div className="text-xs text-white/45 mt-0.5">
                      F1 {(result.model_scores.f1_score * 100).toFixed(1)}% • Acc{' '}
                      {(result.model_scores.accuracy * 100).toFixed(1)}%
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Live Sensitivity + Recommendations */}
            {result && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-6">
                  <div className="text-[11px] uppercase tracking-[0.16em] text-white/40 mb-4">
                    Live Model Sensitivity
                  </div>
                  <div className="flex flex-col gap-3">
                    {result.sensitivity.map((s) => {
                      const positive = s.delta_pct >= 0
                      const barWidth = Math.min(100, Math.abs(s.delta_pct) * 6)
                      return (
                        <div key={s.scenario} className="flex flex-col gap-1">
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-white/70">{s.scenario}</span>
                            <span
                              className={`inline-flex items-center gap-0.5 font-mono ${
                                Math.abs(s.delta_pct) < 0.05
                                  ? 'text-white/40'
                                  : positive
                                    ? 'text-emerald-300'
                                    : 'text-rose-300'
                              }`}
                            >
                              {Math.abs(s.delta_pct) >= 0.05 &&
                                (positive ? (
                                  <ArrowUpRight className="w-3 h-3" />
                                ) : (
                                  <ArrowDownRight className="w-3 h-3" />
                                ))}
                              {s.delta_pct >= 0 ? '+' : ''}
                              {s.delta_pct.toFixed(2)}%
                            </span>
                          </div>
                          <div className="h-1.5 rounded-full bg-white/8 overflow-hidden">
                            <div
                              className={`h-full rounded-full transition-all duration-300 ${
                                positive ? 'bg-emerald-400/75' : 'bg-rose-400/75'
                              }`}
                              style={{ width: `${Math.max(barWidth, 2)}%` }}
                            />
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>

                <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-6">
                  <div className="text-[11px] uppercase tracking-[0.16em] text-white/40 mb-4">
                    Agronomic Insights
                  </div>
                  <div className="flex flex-col gap-4">
                    {result.recommendations.map((rec) => (
                      <div key={rec.title} className="border-b border-white/8 pb-3 last:border-b-0 last:pb-0">
                        <div className="flex items-center justify-between gap-2 mb-1">
                          <span className="text-xs font-semibold text-white">{rec.title}</span>
                          <span className="text-[10px] uppercase tracking-wider text-white/45 shrink-0">
                            {rec.impact}
                          </span>
                        </div>
                        <p className="text-xs text-white/45 leading-relaxed font-light">
                          {rec.detail}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}
