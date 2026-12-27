import { useMemo, useState } from 'react'
import { Award, CheckCircle2, Info } from 'lucide-react'
import { motion } from 'motion/react'
import type { ModelInfo, ScatterPoint } from '../types'

interface MetricsSectionProps {
  modelInfo: ModelInfo | null
}

function pct(val: number, decimals = 2) {
  return `${(val * 100).toFixed(decimals)}%`
}

export function MetricsSection({ modelInfo }: MetricsSectionProps) {
  const [avgMode, setAvgMode] = useState<'weighted' | 'macro'>('weighted')
  const [hoveredPoint, setHoveredPoint] = useState<ScatterPoint | null>(null)

  const maxScatter = useMemo(() => {
    if (!modelInfo?.scatter_sample.length) return 400000
    const mx = Math.max(
      ...modelInfo.scatter_sample.flatMap((p) => [p.actual, p.predicted]),
    )
    return Math.ceil(mx / 50000) * 50000
  }, [modelInfo])

  if (!modelInfo) {
    return (
      <section
        id="metrics"
        className="bg-black text-white py-16 md:py-28 px-6 md:px-12 lg:px-[120px] w-full border-t border-white/10"
      >
        <div className="max-w-[1440px] mx-auto text-white/45 text-sm">
          Loading model evaluation metrics...
        </div>
      </section>
    )
  }

  const reg = modelInfo.performance_metrics
  const cls = modelInfo.classification_metrics

  const clsCards = [
    {
      label: 'Accuracy',
      value: cls.accuracy,
      sub: 'Overall correct yield tier predictions',
    },
    {
      label: avgMode === 'weighted' ? 'Precision (Weighted)' : 'Precision (Macro)',
      value: avgMode === 'weighted' ? cls.precision : cls.precision_macro,
      sub: 'Predicted tier reliability across classes',
    },
    {
      label: avgMode === 'weighted' ? 'Recall (Weighted)' : 'Recall (Macro)',
      value: avgMode === 'weighted' ? cls.recall : cls.recall_macro,
      sub: 'True yield tier capture rate',
    },
    {
      label: avgMode === 'weighted' ? 'F1 Score (Weighted)' : 'F1 Score (Macro)',
      value: avgMode === 'weighted' ? cls.f1_score : cls.f1_macro,
      sub: 'Harmonic mean of precision & recall',
    },
  ]

  const regCards = [
    { label: 'R² Score', value: pct(reg.R2_score, 2), sub: 'Variance explained on test set' },
    {
      label: '5-Fold CV R²',
      value: `${pct(reg.cv_r2_mean, 2)}`,
      sub: `± ${(reg.cv_r2_std * 100).toFixed(2)}% across folds`,
    },
    { label: 'RMSE', value: `${Math.round(reg.RMSE).toLocaleString()}`, sub: 'hg/ha root mean sq. error' },
    { label: 'MAE', value: `${Math.round(reg.MAE).toLocaleString()}`, sub: 'hg/ha mean abs. error' },
    { label: 'MAPE', value: pct(reg.MAPE, 2), sub: 'Mean absolute % error' },
    {
      label: 'Within ±10%',
      value: pct(reg.within_10_pct_accuracy, 1),
      sub: `±20% tolerance: ${pct(reg.within_20_pct_accuracy, 1)}`,
    },
  ]

  return (
    <section
      id="metrics"
      className="bg-black text-white py-16 md:py-28 px-6 md:px-12 lg:px-[120px] w-full border-t border-white/10"
    >
      <div className="w-full max-w-[1440px] mx-auto">
        {/* Heading */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: '-80px' }}
          transition={{ duration: 0.55 }}
          className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-12"
        >
          <div>
            <div className="text-[11px] uppercase tracking-[0.18em] text-white/40 mb-3">
              Validation & Diagnostics
            </div>
            <h2 className="text-[clamp(1.8rem,4vw,3.5rem)] font-medium tracking-tight leading-[1.08]">
              Transparent model{' '}
              <span className="font-dm-serif italic font-normal">evaluation.</span>
            </h2>
          </div>

          <div className="flex flex-col items-start lg:items-end gap-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-white/15 bg-white/[0.04] text-xs text-white/80">
              <Award className="w-3.5 h-3.5 text-emerald-300" />
              <span>Selected: {modelInfo.model_type}</span>
            </div>
            <div className="text-xs text-white/40">
              Evaluated on {modelInfo.dataset_summary.test_rows.toLocaleString()} held-out rows
              ({modelInfo.dataset_summary.duplicates_removed.toLocaleString()} duplicates removed)
            </div>
          </div>
        </motion.div>

        {/* Classification Metrics Header + Toggle */}
        <div className="flex flex-wrap items-center justify-between gap-4 mb-5">
          <div>
            <h3 className="text-base md:text-lg font-medium text-white">
              Classification Scores (Yield-Tier Evaluation)
            </h3>
            <p className="text-xs text-white/40 mt-0.5">{cls.method}</p>
          </div>
          <div className="inline-flex rounded-full border border-white/15 p-1 bg-white/[0.02]">
            {(['weighted', 'macro'] as const).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setAvgMode(mode)}
                className={`px-3.5 py-1 rounded-full text-xs uppercase tracking-wider transition-colors cursor-pointer ${
                  avgMode === mode
                    ? 'bg-white text-black font-semibold'
                    : 'text-white/55 hover:text-white'
                }`}
              >
                {mode}
              </button>
            ))}
          </div>
        </div>

        {/* Accuracy / Precision / Recall / F1 Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          {clsCards.map((card, i) => (
            <motion.div
              key={card.label}
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-60px' }}
              transition={{ duration: 0.4, delay: i * 0.05 }}
              className="rounded-2xl border border-white/10 bg-white/[0.025] p-6 flex flex-col justify-between"
            >
              <div>
                <div className="text-[11px] uppercase tracking-[0.14em] text-white/45 mb-3">
                  {card.label}
                </div>
                <div className="text-4xl md:text-5xl font-dm-serif tracking-tight">
                  {pct(card.value, 2)}
                </div>
              </div>
              <div className="mt-5">
                <div className="h-1.5 rounded-full bg-white/10 overflow-hidden mb-2">
                  <motion.div
                    initial={{ width: 0 }}
                    whileInView={{ width: `${Math.min(100, card.value * 100)}%` }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.9, ease: 'easeOut' }}
                    className="h-full rounded-full bg-white"
                  />
                </div>
                <div className="text-[11px] text-white/40">{card.sub}</div>
              </div>
            </motion.div>
          ))}
        </div>

        {/* Regression Scores Strip */}
        <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-6 md:p-7 mb-10">
          <div className="text-[11px] uppercase tracking-[0.16em] text-white/40 mb-5">
            Native Regression Metrics ({modelInfo.target})
          </div>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-6">
            {regCards.map((c) => (
              <div key={c.label}>
                <div className="text-[10px] uppercase tracking-[0.14em] text-white/40 mb-1">
                  {c.label}
                </div>
                <div className="text-2xl md:text-3xl font-dm-serif tracking-tight">{c.value}</div>
                <div className="text-[11px] text-white/35 mt-0.5">{c.sub}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Confusion Matrix + Per-Class + Methodology */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 mb-10">
          {/* Confusion Matrix */}
          <div className="lg:col-span-6 rounded-2xl border border-white/10 bg-white/[0.02] p-6">
            <div className="flex items-center justify-between mb-5">
              <div>
                <div className="text-[11px] uppercase tracking-[0.16em] text-white/40">
                  Confusion Matrix
                </div>
                <h4 className="text-sm font-medium text-white mt-0.5">
                  Actual (rows) vs Predicted Yield Tier (columns)
                </h4>
              </div>
            </div>

            <div className="overflow-x-auto">
              <div className="min-w-[300px]">
                <div className="grid grid-cols-4 gap-2 mb-2 text-[10px] uppercase tracking-wider text-white/45 text-center">
                  <div />
                  {cls.labels.map((label) => (
                    <div key={label}>Pred: {label}</div>
                  ))}
                </div>
                {cls.confusion_matrix.map((row, rIdx) => {
                  const rowTotal = row.reduce((a, b) => a + b, 0) || 1
                  return (
                    <div key={cls.labels[rIdx]} className="grid grid-cols-4 gap-2 mb-2 items-center">
                      <div className="text-[10px] uppercase tracking-wider text-white/45 pr-2 text-right">
                        True: {cls.labels[rIdx]}
                      </div>
                      {row.map((val, cIdx) => {
                        const share = val / rowTotal
                        const isDiag = rIdx === cIdx
                        return (
                          <div
                            key={`${rIdx}-${cIdx}`}
                            className={`rounded-xl border px-3 py-4 text-center transition-colors ${
                              isDiag
                                ? 'border-emerald-400/35 text-white'
                                : 'border-white/8 text-white/75'
                            }`}
                            style={{
                              backgroundColor: isDiag
                                ? `rgba(52, 211, 153, ${Math.max(0.1, share * 0.42)})`
                                : `rgba(255, 255, 255, ${Math.max(0.02, share * 0.2)})`,
                            }}
                          >
                            <div className="text-lg font-medium font-mono">{val}</div>
                            <div className="text-[10px] text-white/55">
                              {(share * 100).toFixed(1)}%
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  )
                })}
              </div>
            </div>
          </div>

          {/* Per-Class Scores */}
          <div className="lg:col-span-6 rounded-2xl border border-white/10 bg-white/[0.02] p-6 flex flex-col justify-between">
            <div>
              <div className="text-[11px] uppercase tracking-[0.16em] text-white/40">
                Per-Class Diagnostics
              </div>
              <h4 className="text-sm font-medium text-white mt-0.5 mb-5">
                Precision, Recall & F1 across Yield Tiers
              </h4>

              <div className="flex flex-col gap-5">
                {cls.per_class.map((row) => (
                  <div key={row.label}>
                    <div className="flex items-center justify-between text-xs mb-2">
                      <span className="font-semibold text-white">{row.label} Yield</span>
                      <span className="text-white/40 font-mono">
                        n = {row.support.toLocaleString()}
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-3 text-[11px]">
                      {[
                        { k: 'P', v: row.precision },
                        { k: 'R', v: row.recall },
                        { k: 'F1', v: row.f1 },
                      ].map((m) => (
                        <div key={m.k} className="flex flex-col gap-1">
                          <div className="flex justify-between font-mono text-white/65">
                            <span>{m.k}</span>
                            <span>{pct(m.v, 1)}</span>
                          </div>
                          <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                            <div
                              className="h-full rounded-full bg-white/80"
                              style={{ width: `${Math.min(100, m.v * 100)}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-6 flex items-start gap-2.5 rounded-xl border border-white/10 bg-white/[0.02] p-3.5 text-xs text-white/50 leading-relaxed">
              <Info className="w-4 h-4 shrink-0 mt-0.5 text-white/60" />
              <span>
                Because crop yield prediction is a continuous regression task, classification
                scores are computed by binning actual and predicted values into per-crop tertiles
                (<span className="text-white/75">Low / Medium / High</span>) fitted strictly on
                the training split to prevent data leakage.
              </span>
            </div>
          </div>
        </div>

        {/* Scatter Plot + Feature Importance */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 mb-10">
          {/* Actual vs Predicted */}
          <div className="lg:col-span-7 rounded-2xl border border-white/10 bg-white/[0.02] p-6">
            <div className="flex flex-wrap items-start justify-between gap-2 mb-4">
              <div>
                <div className="text-[11px] uppercase tracking-[0.16em] text-white/40">
                  Residual Check
                </div>
                <h4 className="text-sm font-medium text-white mt-0.5">
                  Actual vs. Predicted Yield ({modelInfo.scatter_sample.length} test samples)
                </h4>
              </div>
              <div className="text-xs text-white/50 font-mono min-h-[1.25rem]">
                {hoveredPoint ? (
                  <span>
                    {hoveredPoint.area} • {hoveredPoint.crop}:{' '}
                    {Math.round(hoveredPoint.actual).toLocaleString()} →{' '}
                    {Math.round(hoveredPoint.predicted).toLocaleString()} hg/ha
                  </span>
                ) : (
                  <span className="text-white/30">Hover a point to inspect</span>
                )}
              </div>
            </div>

            <div className="w-full overflow-hidden">
              <svg viewBox="0 0 560 320" className="w-full h-auto" role="img" aria-label="Actual vs predicted crop yield scatter plot">
                {/* Gridlines */}
                {[0, 0.25, 0.5, 0.75, 1].map((t) => {
                  const x = 56 + t * 484
                  const y = 276 - t * 246
                  const labelVal = `${Math.round((t * maxScatter) / 1000)}k`
                  return (
                    <g key={t}>
                      <line x1={56} y1={y} x2={540} y2={y} stroke="rgba(255,255,255,0.08)" />
                      <line x1={x} y1={30} x2={x} y2={276} stroke="rgba(255,255,255,0.05)" />
                      <text x={48} y={y + 4} textAnchor="end" fontSize="10" fill="rgba(255,255,255,0.38)">
                        {labelVal}
                      </text>
                      <text x={x} y={294} textAnchor="middle" fontSize="10" fill="rgba(255,255,255,0.38)">
                        {labelVal}
                      </text>
                    </g>
                  )
                })}

                {/* Ideal y = x line */}
                <line
                  x1={56}
                  y1={276}
                  x2={540}
                  y2={30}
                  stroke="rgba(52,211,153,0.55)"
                  strokeDasharray="4 4"
                  strokeWidth="1.5"
                />

                {/* Points */}
                {modelInfo.scatter_sample.map((p, idx) => {
                  const cx = 56 + Math.min(1, p.actual / maxScatter) * 484
                  const cy = 276 - Math.min(1, p.predicted / maxScatter) * 246
                  const active = hoveredPoint === p
                  return (
                    <circle
                      key={idx}
                      cx={cx}
                      cy={cy}
                      r={active ? 5.5 : 3.2}
                      fill={active ? '#34d399' : 'rgba(255,255,255,0.72)'}
                      stroke={active ? '#000000' : 'none'}
                      strokeWidth={1.5}
                      className="cursor-pointer transition-all"
                      onMouseEnter={() => setHoveredPoint(p)}
                      onMouseLeave={() => setHoveredPoint(null)}
                    />
                  )
                })}

                <text x={298} y={314} textAnchor="middle" fontSize="10" fill="rgba(255,255,255,0.45)">
                  Actual Yield (hg/ha)
                </text>
                <text
                  x={14}
                  y={155}
                  textAnchor="middle"
                  fontSize="10"
                  fill="rgba(255,255,255,0.45)"
                  transform="rotate(-90 14 155)"
                >
                  Predicted (hg/ha)
                </text>
              </svg>
            </div>
          </div>

          {/* Feature Importance */}
          <div className="lg:col-span-5 rounded-2xl border border-white/10 bg-white/[0.02] p-6 flex flex-col justify-between">
            <div>
              <div className="text-[11px] uppercase tracking-[0.16em] text-white/40">
                Feature Attribution
              </div>
              <h4 className="text-sm font-medium text-white mt-0.5 mb-6">
                Normalized Input Importance
              </h4>

              <div className="flex flex-col gap-4">
                {modelInfo.feature_importance.map((fi) => (
                  <div key={fi.feature}>
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      <span className="text-white/80">{fi.label}</span>
                      <span className="font-mono text-white/60">{pct(fi.importance, 1)}</span>
                    </div>
                    <div className="h-2 rounded-full bg-white/8 overflow-hidden">
                      <motion.div
                        initial={{ width: 0 }}
                        whileInView={{ width: `${Math.max(2, fi.importance * 100)}%` }}
                        viewport={{ once: true }}
                        transition={{ duration: 0.8, ease: 'easeOut' }}
                        className="h-full rounded-full bg-white/85"
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-6 flex items-start gap-2.5 rounded-xl border border-emerald-400/20 bg-emerald-400/[0.05] p-3.5 text-xs text-white/65 leading-relaxed">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-300" />
              <span>{modelInfo.previous_artifact_note}</span>
            </div>
          </div>
        </div>

        {/* Model Comparison Table */}
        <div className="rounded-2xl border border-white/10 bg-white/[0.02] overflow-hidden">
          <div className="px-6 py-5 border-b border-white/10">
            <div className="text-[11px] uppercase tracking-[0.16em] text-white/40">
              Benchmark Suite
            </div>
            <h4 className="text-base font-medium text-white mt-0.5">
              5-Model Comparison (Regression & Yield-Tier Classification)
            </h4>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse min-w-[780px]">
              <thead>
                <tr className="border-b border-white/10 text-[10px] uppercase tracking-[0.14em] text-white/40">
                  <th className="py-3.5 px-6 font-medium">Model</th>
                  <th className="py-3.5 px-4 font-medium">R² Score</th>
                  <th className="py-3.5 px-4 font-medium">5-Fold CV R²</th>
                  <th className="py-3.5 px-4 font-medium">RMSE</th>
                  <th className="py-3.5 px-4 font-medium">MAE</th>
                  <th className="py-3.5 px-4 font-medium">Accuracy</th>
                  <th className="py-3.5 px-4 font-medium">Precision</th>
                  <th className="py-3.5 px-4 font-medium">Recall</th>
                  <th className="py-3.5 px-6 font-medium">F1 Score</th>
                </tr>
              </thead>
              <tbody>
                {modelInfo.model_comparison.map((row) => {
                  const isWinner = row.name === modelInfo.model_type
                  return (
                    <tr
                      key={row.name}
                      className={`border-b border-white/6 last:border-b-0 text-sm transition-colors ${
                        isWinner ? 'bg-white/[0.05]' : 'hover:bg-white/[0.025]'
                      }`}
                    >
                      <td className="py-4 px-6 font-medium text-white">
                        <div className="flex items-center gap-2.5">
                          <span>{row.name}</span>
                          {isWinner && (
                            <span className="text-[9px] uppercase tracking-wider px-2 py-0.5 rounded-full bg-emerald-400/15 border border-emerald-400/35 text-emerald-300">
                              Active
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="py-4 px-4 font-mono">{pct(row.R2_score, 2)}</td>
                      <td className="py-4 px-4 font-mono text-white/70">{pct(row.cv_r2_mean, 2)}</td>
                      <td className="py-4 px-4 font-mono text-white/70">
                        {Math.round(row.RMSE).toLocaleString()}
                      </td>
                      <td className="py-4 px-4 font-mono text-white/70">
                        {Math.round(row.MAE).toLocaleString()}
                      </td>
                      <td className="py-4 px-4 font-mono">{pct(row.accuracy, 2)}</td>
                      <td className="py-4 px-4 font-mono">{pct(row.precision, 2)}</td>
                      <td className="py-4 px-4 font-mono">{pct(row.recall, 2)}</td>
                      <td className="py-4 px-6 font-mono font-semibold text-white">
                        {pct(row.f1_score, 2)}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  )
}
