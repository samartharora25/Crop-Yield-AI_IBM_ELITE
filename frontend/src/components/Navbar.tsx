import { useState } from 'react'
import { Menu, X } from 'lucide-react'
import { AnimatePresence, motion } from 'motion/react'
import type { HealthResponse } from '../types'

interface NavbarProps {
  health: HealthResponse | null
}

const navLinks = [
  { href: '#stats', label: 'Overview' },
  { href: '#predict', label: 'Predictor' },
  { href: '#metrics', label: 'Model Metrics' },
  { href: '#insights', label: 'Insights' },
]

export function BrandMark({ className = 'w-6 h-6' }: { className?: string }) {
  return (
    <svg viewBox="0 0 100 100" fill="currentColor" className={className} aria-hidden="true">
      <path d="m53.54,45.42c2.19-3.79,7.67-3.79,9.86,0l4.54,7.87c1.17,2.02,1.17,4.51,0,6.54l-8.15,13.81c-1.68,2.91.42,6.55,3.78,6.55h17.81c3.45,0,5.61-3.74,3.89-6.73l-28.76-49.81c-2.95-5.12-10.34-5.12-13.29,0l-28.46,49.3c-1.86,3.22.46,7.24,4.18,7.24h10.23c2.55,0,4.91-1.36,6.19-3.57l18.18-31.19Z" />
    </svg>
  )
}

export function Navbar({ health }: NavbarProps) {
  const [open, setOpen] = useState(false)
  const isHealthy = health?.status === 'healthy'

  return (
    <header className="sticky top-0 z-50 w-full bg-black/80 backdrop-blur-md border-b border-white/10">
      <div className="max-w-[1440px] mx-auto px-6 md:px-12 lg:px-[120px] h-16 md:h-[72px] flex items-center justify-between">
        <a href="#top" className="flex items-center gap-3 group">
          <BrandMark className="w-7 h-7 text-white transition-transform duration-300 group-hover:scale-105" />
          <span className="text-sm font-semibold tracking-wider uppercase text-white">
            Crop Yield AI
          </span>
        </a>

        <nav className="hidden md:flex items-center gap-8">
          {navLinks.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="text-xs font-medium uppercase tracking-[0.14em] text-white/60 hover:text-white transition-colors"
            >
              {link.label}
            </a>
          ))}
        </nav>

        <div className="hidden md:flex items-center gap-4">
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-full border border-white/10 bg-white/[0.03] text-[11px] text-white/60">
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                isHealthy ? 'bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]' : 'bg-white/30'
              }`}
            />
            <span>{isHealthy ? `${health.model_type} Live` : 'Connecting'}</span>
          </div>
          <a
            href="#predict"
            className="px-4 py-2 rounded-full bg-white text-black text-xs font-semibold uppercase tracking-wider hover:bg-white/85 transition-colors"
          >
            Run Forecast
          </a>
        </div>

        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          className="md:hidden p-2 text-white/80 hover:text-white"
          aria-label="Toggle navigation menu"
        >
          {open ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="md:hidden overflow-hidden border-t border-white/10 bg-black"
          >
            <div className="px-6 py-5 flex flex-col gap-4">
              {navLinks.map((link) => (
                <a
                  key={link.href}
                  href={link.href}
                  onClick={() => setOpen(false)}
                  className="text-sm font-medium uppercase tracking-wider text-white/70 hover:text-white py-1"
                >
                  {link.label}
                </a>
              ))}
              <a
                href="#predict"
                onClick={() => setOpen(false)}
                className="mt-2 text-center px-4 py-2.5 rounded-full bg-white text-black text-xs font-semibold uppercase tracking-wider"
              >
                Run Forecast
              </a>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  )
}
