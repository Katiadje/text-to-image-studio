import { useState, useCallback, useRef } from 'react'

// ─────────────────────────────────────────────────────────────────────────────
// Constants
// ─────────────────────────────────────────────────────────────────────────────

const DEFAULT_FORM = {
  prompt: '',
  negative_prompt: 'blurry, bad quality, distorted, low resolution, ugly, watermark',
  model: 'flux-schnell',
  steps: 30,
  guidance_scale: 7.5,
}

const MODELS = [
  { key: 'flux-schnell', label: 'FLUX.1 Schnell', desc: 'Rapide, très bonne qualité' },
  { key: 'flux-dev',     label: 'FLUX.1 Dev',     desc: 'Meilleure qualité, plus lent' },
]

const PROMPT_EXAMPLES = [
  'A futuristic cyberpunk city at night, neon lights, rain, ultra detailed, 8k',
  'Portrait of a woman in a flower field, golden hour, impressionist painting style',
  'Cozy coffee shop in autumn, warm light, cinematic photography',
  'Abstract geometric art, vibrant colors, minimalist design',
  'Deep ocean with bioluminescent creatures, dark blue tones, dreamlike',
]

// ─────────────────────────────────────────────────────────────────────────────
// Utils
// ─────────────────────────────────────────────────────────────────────────────

function downloadImage(dataUri, prompt) {
  const a = document.createElement('a')
  a.href = dataUri
  a.download = `generated-${prompt.slice(0, 30).replace(/\s+/g, '-')}-${Date.now()}.png`
  a.click()
}

// ─────────────────────────────────────────────────────────────────────────────
// Components
// ─────────────────────────────────────────────────────────────────────────────

function SliderField({ label, value, min, max, step, onChange, hint }) {
  return (
    <div className="slider-field">
      <div className="slider-header">
        <label>{label}</label>
        <span className="slider-value">{value}</span>
      </div>
      {hint && <p style={{ fontSize: '11px', color: 'var(--text-500)', marginBottom: '4px' }}>{hint}</p>}
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={e => onChange(Number(e.target.value))}
      />
      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '11px', color: 'var(--text-500)' }}>
        <span>{min}</span>
        <span>{max}</span>
      </div>
    </div>
  )
}

function GeneratedImageCard({ result, onDownload }) {
  return (
    <div className="image-card">
      <div className="image-wrapper">
        <img
          src={result.image}
          alt={result.prompt}
          className="generated-img"
        />
        <div className="image-overlay">
          <button className="btn-icon" onClick={onDownload}>
            ⬇ Télécharger
          </button>
        </div>
      </div>
      <div className="image-meta">
        <p className="meta-prompt">"{result.prompt}"</p>
        <div className="meta-info">
          <span className="meta-chip purple">🤖 {result.model_used}</span>
          <span className="meta-chip">⏱ {result.generation_time}s</span>
        </div>
      </div>
    </div>
  )
}

function LoadingCard() {
  return (
    <div className="loading-card">
      <div className="loading-spinner-lg" />
      <p className="loading-title">Génération en cours...</p>
      <p className="loading-sub">Le modèle crée votre image.<br />Cela peut prendre 20–60 secondes.</p>
      <div className="loading-steps">
        <div className="loading-dot" />
        <div className="loading-dot" />
        <div className="loading-dot" />
      </div>
    </div>
  )
}

function PlaceholderCard() {
  return (
    <div className="placeholder">
      <div className="placeholder-icon">🖼️</div>
      <p className="placeholder-title">Votre image apparaîtra ici</p>
      <p className="placeholder-sub">
        Saisissez un prompt, ajustez les paramètres si besoin, puis cliquez sur Générer.
      </p>
    </div>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Main App
// ─────────────────────────────────────────────────────────────────────────────

export default function App() {
  const [form, setForm] = useState(DEFAULT_FORM)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [result, setResult] = useState(null)
  const [history, setHistory] = useState([])
  const [advancedOpen, setAdvancedOpen] = useState(false)
  const promptRef = useRef(null)

  const setField = useCallback((key, value) => {
    setForm(prev => ({ ...prev, [key]: value }))
  }, [])

  const handleGenerate = async () => {
    if (!form.prompt.trim()) {
      setError('⚠️ Le prompt ne peut pas être vide.')
      promptRef.current?.focus()
      return
    }
    setLoading(true)
    setError(null)

    try {
      const response = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.detail || `Erreur ${response.status}`)
      }

      setResult(data)
      setHistory(prev => [data, ...prev].slice(0, 8)) // garde les 8 dernières

    } catch (err) {
      setError(err.message || 'Une erreur inattendue est survenue.')
    } finally {
      setLoading(false)
    }
  }

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) handleGenerate()
  }

  const handleRandomPrompt = () => {
    const random = PROMPT_EXAMPLES[Math.floor(Math.random() * PROMPT_EXAMPLES.length)]
    setField('prompt', random)
  }

  return (
    <div className="app">
      {/* Header */}
      <header className="header">
        <div className="header-left">
          <span className="header-emoji">🎨</span>
          <h1 className="header-title">
            Text to <span>Image Studio</span>
          </h1>
        </div>
        <span className="header-badge">Stable Diffusion</span>
      </header>

      {/* Main */}
      <main className="main">

        {/* ── LEFT PANEL : Contrôles ── */}
        <aside className="panel">
          <p className="panel-title">⚙️ Paramètres</p>

          {/* Prompt */}
          <div className="field">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <label htmlFor="prompt">✍️ Prompt</label>
              <button
                className="btn-icon"
                style={{ fontSize: '11px', padding: '4px 8px' }}
                onClick={handleRandomPrompt}
              >
                🎲 Aléatoire
              </button>
            </div>
            <textarea
              ref={promptRef}
              id="prompt"
              rows={4}
              placeholder="Décrivez l'image que vous voulez générer... (Ctrl+Entrée pour générer)"
              value={form.prompt}
              onChange={e => setField('prompt', e.target.value)}
              onKeyDown={handleKeyDown}
            />
          </div>

          {/* Modèle */}
          <div className="field">
            <label htmlFor="model">🤖 Modèle</label>
            <select
              id="model"
              value={form.model}
              onChange={e => setField('model', e.target.value)}
            >
              {MODELS.map(m => (
                <option key={m.key} value={m.key}>
                  {m.label} — {m.desc}
                </option>
              ))}
            </select>
          </div>

          {/* Advanced settings accordion */}
          <div>
            <button
              className="accordion-btn"
              onClick={() => setAdvancedOpen(o => !o)}
            >
              <span>🎛️ Paramètres avancés</span>
              <span>{advancedOpen ? '▲' : '▼'}</span>
            </button>

            {advancedOpen && (
              <div className="accordion-content" style={{ marginTop: '12px' }}>
                {/* Negative prompt */}
                <div className="field">
                  <label htmlFor="negative_prompt">🚫 Negative prompt</label>
                  <textarea
                    id="negative_prompt"
                    rows={2}
                    value={form.negative_prompt}
                    onChange={e => setField('negative_prompt', e.target.value)}
                  />
                </div>

                {/* Steps */}
                <SliderField
                  label="🔁 Steps (étapes de débruitage)"
                  value={form.steps}
                  min={10}
                  max={50}
                  step={1}
                  onChange={v => setField('steps', v)}
                  hint="Plus de steps = meilleure qualité, plus lent"
                />

                {/* Guidance scale */}
                <SliderField
                  label="🎯 Guidance Scale (CFG)"
                  value={form.guidance_scale}
                  min={1}
                  max={20}
                  step={0.5}
                  onChange={v => setField('guidance_scale', v)}
                  hint="Fidélité au prompt (7–8 recommandé)"
                />
              </div>
            )}
          </div>

          {/* Error */}
          {error && (
            <div className="error-box">
              <span>⚠️</span>
              <span>{error}</span>
            </div>
          )}

          {/* Generate button */}
          <button
            className="btn-generate"
            onClick={handleGenerate}
            disabled={loading}
          >
            <div className="btn-inner">
              {loading
                ? <><div className="spinner" /> Génération en cours...</>
                : <>✨ Générer l'image</>
              }
            </div>
          </button>

          {/* Raccourci clavier hint */}
          <p style={{ fontSize: '11px', color: 'var(--text-500)', textAlign: 'center' }}>
            Raccourci : Ctrl + Entrée dans le prompt
          </p>
        </aside>

        {/* ── RIGHT PANEL : Output ── */}
        <div className="output-panel">

          {/* Image principale */}
          {loading
            ? <LoadingCard />
            : result
              ? <GeneratedImageCard
                  result={result}
                  onDownload={() => downloadImage(result.image, result.prompt)}
                />
              : <PlaceholderCard />
          }

          {/* Historique */}
          {history.length > 1 && (
            <div className="history-section">
              <p className="history-title">🕘 Générations précédentes</p>
              <div className="history-grid">
                {history.slice(1).map((item, i) => (
                  <div
                    key={i}
                    className="history-thumb"
                    onClick={() => setResult(item)}
                    title={item.prompt}
                  >
                    <img src={item.image} alt={item.prompt} />
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </main>
    </div>
  )
}
