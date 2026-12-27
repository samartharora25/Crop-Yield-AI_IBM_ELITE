import { BrandMark } from './Navbar'
import type { HealthResponse } from '../types'

interface FooterProps {
  health: HealthResponse | null
}

export function Footer({ health }: FooterProps) {
  return (
    <footer className="bg-black text-white border-t border-white/10 py-14 px-6 md:px-12 lg:px-[120px]">
      <div className="max-w-[1440px] mx-auto flex flex-col md:flex-row items-start md:items-center justify-between gap-8">
        <div className="flex items-center gap-3.5">
          <BrandMark className="w-7 h-7 text-white/90" />
          <div>
            <div className="text-sm font-semibold tracking-wider uppercase">Crop Yield AI</div>
            <div className="text-xs text-white/40 mt-0.5">
              Built by Samarth Arora
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-6 text-xs text-white/50">
          <a href="#stats" className="hover:text-white transition-colors">
            Overview
          </a>
          <a href="#predict" className="hover:text-white transition-colors">
            Predictor
          </a>
          <a href="#metrics" className="hover:text-white transition-colors">
            Model Metrics
          </a>
          <a href="#insights" className="hover:text-white transition-colors">
            Insights
          </a>
          <a
            href="https://github.com/samartharora25/Crop-Yield-AI_IBM_ELITE"
            target="_blank"
            rel="noreferrer"
            className="hover:text-white transition-colors"
          >
            GitHub
          </a>
        </div>

        <div className="text-[11px] text-white/35 font-mono">
          {health?.status === 'healthy'
            ? `API online • ${health.model_type} • R² ${(health.r2_score * 100).toFixed(2)}%`
            : 'API status: standby'}
        </div>
      </div>
    </footer>
  )
}
