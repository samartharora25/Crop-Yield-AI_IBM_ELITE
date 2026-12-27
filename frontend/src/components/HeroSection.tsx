import { ArrowDownRight, ArrowUpRight, Sparkles } from 'lucide-react'
import { motion } from 'motion/react'
import type { ModelInfo } from '../types'

interface HeroSectionProps {
  modelInfo: ModelInfo | null
}

export function HeroSection({ modelInfo }: HeroSectionProps) {
  const r2 = modelInfo ? `${(modelInfo.performance_metrics.R2_score * 100).toFixed(2)}%` : '—'
  const acc = modelInfo ? `${(modelInfo.classification_metrics.accuracy * 100).toFixed(1)}%` : '—'
  const f1 = modelInfo ? `${(modelInfo.classification_metrics.f1_score * 100).toFixed(1)}%` : '—'
  const rows = modelInfo ? modelInfo.dataset_summary.deduplicated_rows.toLocaleString() : '—'
  const countries = modelInfo ? modelInfo.dataset_summary.countries : '—'
  const crops = modelInfo ? modelInfo.dataset_summary.crops : '—'

  return (
    <section
      id="top"
      className="relative w-full bg-black text-white overflow-hidden pt-16 pb-16 md:pt-28 md:pb-24 px-6 md:px-12 lg:px-[120px]"
    >
      {/* Subtle monochrome editorial ambient glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-40 left-1/2 -translate-x-1/2 w-[900px] h-[520px] rounded-full opacity-25 blur-[140px]"
        style={{
          background:
            'radial-gradient(ellipse at center, rgba(255,255,255,0.22) 0%, rgba(16,185,129,0.08) 45%, rgba(0,0,0,0) 75%)',
        }}
      />

      <div className="relative w-full max-w-[1440px] mx-auto">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, ease: 'easeOut' }}
          className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border border-white/15 bg-white/[0.04] text-[11px] uppercase tracking-[0.16em] text-white/70 mb-8"
        >
          <Sparkles className="w-3.5 h-3.5 text-white/80" />
          <span>
            {modelInfo
              ? `${modelInfo.model_type} • Trained on ${rows} FAO Harvest Records`
              : 'Precision Agricultural Intelligence'}
          </span>
        </motion.div>

        <motion.h1
          initial={{ opacity: 0, y: 24 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.08, ease: 'easeOut' }}
          className="text-[clamp(2.4rem,6.5vw,5.5rem)] font-medium tracking-tight leading-[1.03] max-w-5xl"
        >
          Forecast every harvest with{' '}
          <span className="font-dm-serif italic font-normal text-white">
            measurable precision.
          </span>
        </motion.h1>

        <motion.p
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.16, ease: 'easeOut' }}
          className="mt-7 text-base md:text-xl text-white/45 font-light leading-relaxed max-w-2xl"
        >
          An end-to-end machine learning platform uniting climate, pesticide, and regional harvest
          data across {countries} countries and {crops} staple crops—with live yield forecasts,
          sensitivity probing, and transparent regression and classification scoring.
        </motion.p>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.24, ease: 'easeOut' }}
          className="mt-10 flex flex-wrap items-center gap-4"
        >
          <a
            href="#predict"
            className="inline-flex items-center gap-2 px-6 py-3.5 rounded-full bg-white text-black text-sm font-semibold tracking-wide hover:bg-white/85 transition-colors"
          >
            Launch Yield Predictor
            <ArrowUpRight className="w-4 h-4" />
          </a>
          <a
            href="#metrics"
            className="inline-flex items-center gap-2 px-6 py-3.5 rounded-full border border-white/20 text-white text-sm font-medium tracking-wide hover:bg-white/10 transition-colors"
          >
            Inspect Model Scores
            <ArrowDownRight className="w-4 h-4 text-white/60" />
          </a>
        </motion.div>

        {/* Live Model Telemetry Strip */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.7, delay: 0.34, ease: 'easeOut' }}
          className="mt-16 pt-8 border-t border-white/10 grid grid-cols-2 md:grid-cols-4 gap-8"
        >
          <div>
            <div className="text-[11px] uppercase tracking-[0.14em] text-white/40 mb-1">
              R² Score
            </div>
            <div className="text-3xl md:text-4xl font-dm-serif tracking-tight">{r2}</div>
          </div>
          <div>
            <div className="text-[11px] uppercase tracking-[0.14em] text-white/40 mb-1">
              Tier Accuracy
            </div>
            <div className="text-3xl md:text-4xl font-dm-serif tracking-tight">{acc}</div>
          </div>
          <div>
            <div className="text-[11px] uppercase tracking-[0.14em] text-white/40 mb-1">
              Weighted F1
            </div>
            <div className="text-3xl md:text-4xl font-dm-serif tracking-tight">{f1}</div>
          </div>
          <div>
            <div className="text-[11px] uppercase tracking-[0.14em] text-white/40 mb-1">
              Clean Dataset
            </div>
            <div className="text-3xl md:text-4xl font-dm-serif tracking-tight">{rows}</div>
          </div>
        </motion.div>
      </div>
    </section>
  )
}
