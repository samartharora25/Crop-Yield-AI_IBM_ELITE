import { useEffect, useState } from 'react'
import { Footer } from './components/Footer'
import { HeroSection } from './components/HeroSection'
import { InsightsSection } from './components/InsightsSection'
import { MetricsSection } from './components/MetricsSection'
import { Navbar } from './components/Navbar'
import { PredictorSection } from './components/PredictorSection'
import { StatsSection } from './components/StatsSection'
import type {
  HealthResponse,
  InsightsResponse,
  MetadataResponse,
  ModelInfo,
} from './types'

export function App() {
  const [health, setHealth] = useState<HealthResponse | null>(null)
  const [metadata, setMetadata] = useState<MetadataResponse | null>(null)
  const [modelInfo, setModelInfo] = useState<ModelInfo | null>(null)
  const [insights, setInsights] = useState<InsightsResponse | null>(null)
  const [apiError, setApiError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    async function loadAll() {
      try {
        const [hRes, mRes, infoRes, insRes] = await Promise.all([
          fetch('/health'),
          fetch('/api/metadata'),
          fetch('/api/metrics'),
          fetch('/api/insights'),
        ])
        if (!active) return
        if (!hRes.ok || !mRes.ok || !infoRes.ok || !insRes.ok) {
          throw new Error('Backend API returned an unexpected status.')
        }
        const [h, m, info, ins] = await Promise.all([
          hRes.json() as Promise<HealthResponse>,
          mRes.json() as Promise<MetadataResponse>,
          infoRes.json() as Promise<ModelInfo>,
          insRes.json() as Promise<InsightsResponse>,
        ])
        if (!active) return
        setHealth(h)
        setMetadata(m)
        setModelInfo(info)
        setInsights(ins)
      } catch (err) {
        if (!active) return
        setApiError(
          err instanceof Error
            ? err.message
            : 'Unable to connect to the Flask prediction backend.',
        )
      }
    }
    void loadAll()
    return () => {
      active = false
    }
  }, [])

  return (
    <div className="min-h-screen bg-black font-sans text-white">
      <Navbar health={health} />

      {apiError && (
        <div className="bg-rose-500/10 border-b border-rose-400/25 text-rose-200 text-xs text-center py-2.5 px-6">
          API connection issue: {apiError}. Start the backend with{' '}
          <code className="font-mono text-white">python api/index.py</code>.
        </div>
      )}

      <main>
        <HeroSection modelInfo={modelInfo} />
        <StatsSection />
        <PredictorSection metadata={metadata} />
        <MetricsSection modelInfo={modelInfo} />
        <InsightsSection insights={insights} />
      </main>

      <Footer health={health} />
    </div>
  )
}

export default App
