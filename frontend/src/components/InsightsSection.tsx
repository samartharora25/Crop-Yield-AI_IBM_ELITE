import { useMemo, useState } from 'react'
import { motion } from 'motion/react'
import type { InsightsResponse, YearlyTrendPoint } from '../types'

interface InsightsSectionProps {
  insights: InsightsResponse | null
}

type TrendMetric = 'avg_yield' | 'avg_rainfall' | 'avg_temp'

const TREND_META: Record<TrendMetric, { label: string; unit: string; format: (v: number) => string }> = {
  avg_yield: {
    label: 'Avg Yield',
    unit: 'hg/ha',
    format: (v) => `${Math.round(v).toLocaleString()} hg/ha`,
  },
  avg_rainfall: {
    label: 'Avg Rainfall',
    unit: 'mm/yr',
    format: (v) => `${Math.round(v).toLocaleString()} mm`,
  },
  avg_temp: {
    label: 'Avg Temp',
    unit: '°C',
    format: (v) => `${v.toFixed(2)} °C`,
  },
}

export function InsightsSection({ insights }: InsightsSectionProps) {
  const [trendMetric, setTrendMetric] = useState<TrendMetric>('avg_yield')
  const [hoveredYear, setHoveredYear] = useState<YearlyTrendPoint | null>(null)

  const chartBounds = useMemo(() => {
    if (!insights?.yearly_trend.length) return { min: 0, max: 1 }
    const vals = insights.yearly_trend.map((d) => d[trendMetric])
    const min = Math.min(...vals)
    const max = Math.max(...vals)
    const pad = (max - min) * 0.15 || 1
    return { min: min - pad, max: max + pad }
  }, [insights, trendMetric])

  const maxCropYield = useMemo(() => {
    if (!insights?.crop_summary.length) return 1
    return Math.max(...insights.crop_summary.map((c) => c.avg_yield))
  }, [insights])

  if (!insights) {
    return null
  }

  const pts = insights.yearly_trend
  const W = 720
  const H = 260
  const padL = 56
  const padR = 20
  const padT = 20
  const padB = 34
  const innerW = W - padL - padR
  const innerH = H - padT - padB

  const toX = (i: number) => padL + (i / Math.max(1, pts.length - 1)) * innerW
  const toY = (v: number) =>
    padT + innerH - ((v - chartBounds.min) / Math.max(0.001, chartBounds.max - chartBounds.min)) * innerH

  const linePath = pts
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${toX(i).toFixed(1)} ${toY(p[trendMetric]).toFixed(1)}`)
    .join(' ')
  const areaPath = `${linePath} L ${toX(pts.length - 1).toFixed(1)} ${(padT + innerH).toFixed(1)} L ${toX(0).toFixed(1)} ${(padT + innerH).toFixed(1)} Z`

  return (
    <section
      id="insights"
      className="bg-black text-white py-16 md:py-28 px-6 md:px-12 lg:px-[120px] w-full border-t border-white/10"
    >
      <div className="w-full max-w-[1440px] mx-auto">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-80px' }}
          transition={{ duration: 0.55 }}
          className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-12"
        >
          <div>
            <div className="text-[11px] uppercase tracking-[0.18em] text-white/40 mb-3">
              Dataset Intelligence
            </div>
            <h2 className="text-[clamp(1.8rem,4vw,3.5rem)] font-medium tracking-tight leading-[1.08]">
              Historical yield{' '}
              <span className="font-dm-serif italic font-normal">landscape.</span>
            </h2>
          </div>
          <p className="text-sm md:text-base text-white/45 font-light max-w-md leading-relaxed">
            Derived directly from {insights.dataset_summary.deduplicated_rows.toLocaleString()}{' '}
            deduplicated observations spanning {insights.dataset_summary.year_min}–
            {insights.dataset_summary.year_max} across {insights.dataset_summary.countries}{' '}
            countries.
          </p>
        </motion.div>

        {/* Yearly Trend Chart */}
        <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-6 md:p-8 mb-8">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
            <div>
              <div className="text-[11px] uppercase tracking-[0.16em] text-white/40">
                Global Trajectory ({insights.dataset_summary.year_min}–
                {insights.dataset_summary.year_max})
              </div>
              <div className="text-sm font-medium text-white mt-1">
                {hoveredYear
                  ? `${hoveredYear.year}: ${TREND_META[trendMetric].format(hoveredYear[trendMetric])} (${hoveredYear.records.toLocaleString()} records)`
                  : `Showing annual global ${TREND_META[trendMetric].label.toLowerCase()}`}
              </div>
            </div>

            <div className="inline-flex rounded-full border border-white/15 p-1 bg-white/[0.02]">
              {(Object.keys(TREND_META) as TrendMetric[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setTrendMetric(m)}
                  className={`px-3.5 py-1 rounded-full text-xs transition-colors cursor-pointer ${
                    trendMetric === m
                      ? 'bg-white text-black font-semibold'
                      : 'text-white/55 hover:text-white'
                  }`}
                >
                  {TREND_META[m].label}
                </button>
              ))}
            </div>
          </div>

          <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" role="img" aria-label="Yearly trend chart">
            <defs>
              <linearGradient id="trendGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="rgba(255,255,255,0.22)" />
                <stop offset="100%" stopColor="rgba(255,255,255,0)" />
              </linearGradient>
            </defs>

            {[0, 0.33, 0.66, 1].map((t) => {
              const v = chartBounds.min + t * (chartBounds.max - chartBounds.min)
              const y = padT + innerH - t * innerH
              return (
                <g key={t}>
                  <line x1={padL} y1={y} x2={W - padR} y2={y} stroke="rgba(255,255,255,0.08)" />
                  <text x={padL - 8} y={y + 4} textAnchor="end" fontSize="10" fill="rgba(255,255,255,0.4)">
                    {trendMetric === 'avg_temp'
                      ? `${v.toFixed(1)}°`
                      : trendMetric === 'avg_yield'
                        ? `${Math.round(v / 1000)}k`
                        : `${Math.round(v)}`}
                  </text>
                </g>
              )
            })}

            <path d={areaPath} fill="url(#trendGrad)" />
            <path d={linePath} fill="none" stroke="rgba(255,255,255,0.9)" strokeWidth="2" />

            {pts.map((p, i) => {
              const cx = toX(i)
              const cy = toY(p[trendMetric])
              const isActive = hoveredYear?.year === p.year
              const showLabel = i === 0 || i === pts.length - 1 || i % 4 === 0
              return (
                <g key={p.year}>
                  {showLabel && (
                    <text
                      x={cx}
                      y={H - 10}
                      textAnchor="middle"
                      fontSize="10"
                      fill="rgba(255,255,255,0.38)"
                    >
                      {p.year}
                    </text>
                  )}
                  <circle
                    cx={cx}
                    cy={cy}
                    r={isActive ? 5 : 3}
                    fill={isActive ? '#34d399' : '#ffffff'}
                    className="cursor-pointer transition-all"
                    onMouseEnter={() => setHoveredYear(p)}
                    onMouseLeave={() => setHoveredYear(null)}
                  />
                </g>
              )
            })}
          </svg>
        </div>

        {/* Crop Benchmarks + Top Regions */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Crop Benchmarks */}
          <div className="lg:col-span-6 rounded-2xl border border-white/10 bg-white/[0.02] p-6">
            <div className="text-[11px] uppercase tracking-[0.16em] text-white/40">
              Crop Benchmarks
            </div>
            <h4 className="text-base font-medium text-white mt-0.5 mb-6">
              Mean Yield Across All 10 Crops
            </h4>

            <div className="flex flex-col gap-4">
              {insights.crop_summary.map((c) => (
                <div key={c.crop}>
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="font-medium text-white">{c.crop}</span>
                    <span className="font-mono text-white/65">
                      {Math.round(c.avg_yield).toLocaleString()} hg/ha
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-white/8 overflow-hidden mb-1">
                    <div
                      className="h-full rounded-full bg-white/80"
                      style={{ width: `${(c.avg_yield / maxCropYield) * 100}%` }}
                    />
                  </div>
                  <div className="flex flex-wrap gap-x-4 text-[10px] text-white/35">
                    <span>{c.countries} countries</span>
                    <span>{Math.round(c.avg_rainfall)} mm rain</span>
                    <span>{c.avg_temp.toFixed(1)}°C avg</span>
                    <span>{c.records.toLocaleString()} rows</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Top Regions */}
          <div className="lg:col-span-6 rounded-2xl border border-white/10 bg-white/[0.02] overflow-hidden">
            <div className="px-6 py-5 border-b border-white/10">
              <div className="text-[11px] uppercase tracking-[0.16em] text-white/40">
                Top Producing Regions
              </div>
              <h4 className="text-base font-medium text-white mt-0.5">
                Highest Average Yield (≥50 observations)
              </h4>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse min-w-[440px]">
                <thead>
                  <tr className="border-b border-white/10 text-[10px] uppercase tracking-[0.14em] text-white/40">
                    <th className="py-3 px-6 font-medium">Region</th>
                    <th className="py-3 px-3 font-medium">Avg Yield</th>
                    <th className="py-3 px-3 font-medium">Rainfall</th>
                    <th className="py-3 px-3 font-medium">Temp</th>
                    <th className="py-3 px-6 font-medium text-right">Crops</th>
                  </tr>
                </thead>
                <tbody>
                  {insights.top_regions.map((r, i) => (
                    <tr
                      key={r.area}
                      className="border-b border-white/6 last:border-b-0 text-xs hover:bg-white/[0.025] transition-colors"
                    >
                      <td className="py-3 px-6 text-white font-medium">
                        <span className="text-white/30 font-mono mr-2">{String(i + 1).padStart(2, '0')}</span>
                        {r.area}
                      </td>
                      <td className="py-3 px-3 font-mono text-white/85">
                        {Math.round(r.avg_yield).toLocaleString()}
                      </td>
                      <td className="py-3 px-3 font-mono text-white/55">
                        {Math.round(r.avg_rainfall)} mm
                      </td>
                      <td className="py-3 px-3 font-mono text-white/55">
                        {r.avg_temp.toFixed(1)}°C
                      </td>
                      <td className="py-3 px-6 font-mono text-white/55 text-right">{r.crops}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
