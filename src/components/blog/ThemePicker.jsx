import { useState } from 'react'
import { Check, Sun, Moon } from 'lucide-react'
import { supabase } from '../../lib/supabase'
import { useAuth } from '../../context/AuthContext'
import { PRESETS, ACCENTS, FONTS, BACKGROUNDS, BG_STYLES, resolveTheme, themeStyle, swatchColor } from '../../lib/theme'

// Only keys that differ from the chosen preset are stored, so changing a
// preset later doesn't leave stale overrides behind.
function compact(draft) {
  const t = resolveTheme(draft)
  const out = { preset: t.preset.id }
  if (t.accent.id !== t.preset.accent) out.accent = t.accent.id
  if (t.font.id !== t.preset.font) out.font = t.font.id
  if (t.mode !== t.preset.mode) out.mode = t.mode
  if (t.customNeutral) out.neutral = t.neutral
  if (t.bgStyle !== 'flat') out.bgStyle = t.bgStyle
  return out
}

function Preview({ theme }) {
  const t = resolveTheme(theme)
  return (
    <div className="blog-theme rounded-xl overflow-hidden border border-black/10 bg-slate-950 text-slate-100 p-4" style={themeStyle(theme)}>
      <div className="flex items-center justify-between border-b border-slate-800 pb-2 mb-3">
        <p className="font-bold text-slate-50 text-lg leading-tight">Our travel blog</p>
        <span className="text-xs bg-indigo-600 text-white px-2.5 py-1 rounded-lg">Follow</span>
      </div>
      <div className="rounded-xl bg-slate-900 border border-slate-800 p-3">
        <p className="font-semibold text-slate-50 text-base">Three days in Lisbon</p>
        <p className="text-xs text-slate-500 mt-0.5">June 4, 2026 · by @you</p>
        <p className="text-sm text-slate-300 mt-2" style={{ fontFamily: t.font.body }}>
          Tiles, trams and far too many pastries. Read the <span className="text-indigo-400 underline">full story</span>.
        </p>
        <span className="inline-block mt-2 text-[10px] px-1.5 py-0.5 rounded-full bg-indigo-500/10 text-indigo-300 border border-indigo-500/20">
          Portugal
        </span>
      </div>
    </div>
  )
}

export default function ThemePicker({ blog }) {
  const { refreshBlogs } = useAuth()
  const saved = compact(blog.theme)
  const [draft, setDraft] = useState(saved)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)

  const t = resolveTheme(draft)
  const dirty = JSON.stringify(compact(draft)) !== JSON.stringify(saved)
  const set = patch => setDraft(d => compact({ ...d, ...patch }))

  async function save() {
    setSaving(true)
    setError(null)
    const { error } = await supabase.from('blogs').update({ theme: compact(draft) }).eq('id', blog.id)
    setSaving(false)
    if (error) setError(error.message)
    else await refreshBlogs()
  }

  return (
    <div className="space-y-3 pt-1">
      <p className="text-xs font-medium text-gray-600">Look &amp; feel</p>

      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {PRESETS.map(p => {
          const active = t.preset.id === p.id
          return (
            <button
              key={p.id}
              type="button"
              onClick={() => setDraft({ preset: p.id })}
              className={`blog-theme text-left rounded-lg p-2 border bg-slate-950 ${active ? 'ring-2 ring-offset-1 ring-gray-900 border-transparent' : 'border-gray-300 hover:border-gray-500'}`}
              style={themeStyle({ preset: p.id })}
            >
              <span className="block text-sm font-semibold text-slate-50 leading-tight">{p.label}</span>
              <span className="flex gap-1 mt-1.5">
                <span className="w-3 h-3 rounded-full bg-indigo-500" />
                <span className="w-3 h-3 rounded-full bg-slate-700" />
                <span className="w-3 h-3 rounded-full bg-slate-900 border border-slate-700" />
              </span>
            </button>
          )
        })}
      </div>

      <div>
        <p className="text-[11px] text-gray-500 mb-1">Accent color</p>
        <div className="flex flex-wrap gap-1.5">
          {ACCENTS.map(a => (
            <button
              key={a.id}
              type="button"
              title={a.label}
              aria-label={a.label}
              onClick={() => set({ accent: a.id })}
              className="w-6 h-6 rounded-full flex items-center justify-center ring-offset-1"
              style={{ background: `hsl(${a.h} ${a.s}% 50%)`, boxShadow: t.accent.id === a.id ? '0 0 0 2px white, 0 0 0 4px #111827' : undefined }}
            >
              {t.accent.id === a.id && <Check className="w-3.5 h-3.5 text-white" />}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap gap-x-6 gap-y-2">
        <div>
          <p className="text-[11px] text-gray-500 mb-1">Fonts</p>
          <div className="flex flex-wrap gap-1.5">
            {FONTS.map(f => (
              <button
                key={f.id}
                type="button"
                onClick={() => set({ font: f.id })}
                className={`px-2.5 py-1 rounded-lg border text-sm ${t.font.id === f.id ? 'border-gray-900 bg-gray-900 text-white' : 'border-gray-300 text-gray-700 hover:border-gray-500'}`}
                style={{ fontFamily: f.heading }}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>
        <div>
          <p className="text-[11px] text-gray-500 mb-1">Mode</p>
          <div className="flex gap-1.5">
            {[['dark', Moon, 'Dark'], ['light', Sun, 'Light']].map(([id, Icon, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => set({ mode: id })}
                className={`flex items-center gap-1 px-2.5 py-1 rounded-lg border text-sm ${t.mode === id ? 'border-gray-900 bg-gray-900 text-white' : 'border-gray-300 text-gray-700 hover:border-gray-500'}`}
              >
                <Icon className="w-3.5 h-3.5" /> {label}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div>
        <p className="text-[11px] text-gray-500 mb-1">Background color</p>
        <div className="flex flex-wrap gap-1.5">
          {BACKGROUNDS.map(b => {
            const active = t.neutral.h === b.h && t.neutral.s === b.s
            return (
              <button
                key={b.id}
                type="button"
                title={b.label}
                aria-label={b.label}
                onClick={() => set({ neutral: { h: b.h, s: b.s } })}
                className="w-7 h-7 rounded-lg border border-black/20 flex items-center justify-center"
                style={{ background: swatchColor(b, t.mode), boxShadow: active ? '0 0 0 2px white, 0 0 0 4px #111827' : undefined }}
              >
                {active && <Check className="w-3.5 h-3.5" style={{ color: t.mode === 'dark' ? 'white' : '#111827' }} />}
              </button>
            )
          })}
        </div>
        <div className="grid grid-cols-[4.5rem_1fr] items-center gap-x-2 gap-y-1 mt-2 max-w-xs">
          <label className="text-[11px] text-gray-500" htmlFor={`hue-${blog.id}`}>Shade</label>
          <input
            id={`hue-${blog.id}`}
            type="range" min="0" max="359" value={t.neutral.h}
            onChange={e => set({ neutral: { h: Number(e.target.value), s: t.neutral.s || 20 } })}
            className="w-full h-2 rounded-full appearance-none cursor-pointer"
            style={{ background: 'linear-gradient(to right, hsl(0 60% 50%), hsl(60 60% 50%), hsl(120 60% 50%), hsl(180 60% 50%), hsl(240 60% 50%), hsl(300 60% 50%), hsl(359 60% 50%))' }}
          />
          <label className="text-[11px] text-gray-500" htmlFor={`sat-${blog.id}`}>Color amount</label>
          <input
            id={`sat-${blog.id}`}
            type="range" min="0" max="50" value={t.neutral.s}
            onChange={e => set({ neutral: { h: t.neutral.h, s: Number(e.target.value) } })}
            className="w-full accent-gray-700"
          />
        </div>
      </div>

      <div>
        <p className="text-[11px] text-gray-500 mb-1">Background style</p>
        <div className="flex flex-wrap gap-1.5">
          {BG_STYLES.map(b => (
            <button
              key={b.id}
              type="button"
              onClick={() => set({ bgStyle: b.id })}
              className={`px-2.5 py-1 rounded-lg border text-sm ${t.bgStyle === b.id ? 'border-gray-900 bg-gray-900 text-white' : 'border-gray-300 text-gray-700 hover:border-gray-500'}`}
            >
              {b.label}
            </button>
          ))}
        </div>
      </div>

      <Preview theme={draft} />

      {dirty && (
        <div className="flex items-center gap-2">
          <button onClick={save} disabled={saving} className="text-xs bg-indigo-600 text-white px-3 py-1.5 rounded-lg hover:bg-indigo-700 disabled:opacity-50">
            {saving ? 'Saving…' : 'Save look'}
          </button>
          <button onClick={() => setDraft(saved)} className="text-xs text-gray-500 hover:text-gray-700">Undo changes</button>
        </div>
      )}
      {error && <p className="text-xs text-red-500">{error}</p>}
    </div>
  )
}
