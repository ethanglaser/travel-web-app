// Per-blog look & feel. A blog stores a small `theme` object ({ preset, accent,
// font, mode }, any key optional). Tailwind's `slate` and `indigo` colors read
// CSS variables (see tailwind.config.js), so setting those variables on a
// wrapper re-colors everything inside it without touching component classes.

export const SHADES = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950]

export const ACCENTS = [
  { id: 'indigo', label: 'Indigo', h: 239, s: 80 },
  { id: 'sky', label: 'Sky', h: 200, s: 85 },
  { id: 'teal', label: 'Teal', h: 175, s: 70 },
  { id: 'emerald', label: 'Emerald', h: 152, s: 60 },
  { id: 'amber', label: 'Amber', h: 38, s: 92 },
  { id: 'terracotta', label: 'Terracotta', h: 15, s: 70 },
  { id: 'rose', label: 'Rose', h: 345, s: 75 },
  { id: 'violet', label: 'Violet', h: 265, s: 70 },
]

export const FONTS = [
  { id: 'sans', label: 'Clean', heading: "'Inter', system-ui, sans-serif", body: "'Inter', system-ui, sans-serif" },
  { id: 'editorial', label: 'Editorial', heading: "'Playfair Display', Georgia, serif", body: "'Inter', system-ui, sans-serif" },
  { id: 'serif', label: 'Storybook', heading: "'Lora', Georgia, serif", body: "'Lora', Georgia, serif" },
  { id: 'journal', label: 'Journal', heading: "'Caveat', cursive", body: "'Lora', Georgia, serif" },
]

// Background colors, independent of the preset: each is the tint of the page,
// surfaces and borders (the `slate` scale). They render darkish in Dark mode and
// paler in Light mode, so one list serves both.
export const BACKGROUNDS = [
  { id: 'navy', label: 'Navy', h: 222, s: 30 },
  { id: 'ocean', label: 'Ocean', h: 200, s: 32 },
  { id: 'charcoal', label: 'Charcoal', h: 220, s: 6 },
  { id: 'neutral', label: 'Neutral', h: 0, s: 0 },
  { id: 'forest', label: 'Forest', h: 150, s: 16 },
  { id: 'sage', label: 'Sage', h: 100, s: 18 },
  { id: 'sand', label: 'Sand', h: 36, s: 30 },
  { id: 'cream', label: 'Cream', h: 45, s: 14 },
  { id: 'clay', label: 'Clay', h: 20, s: 22 },
  { id: 'blush', label: 'Blush', h: 345, s: 20 },
  { id: 'plum', label: 'Plum', h: 290, s: 18 },
  { id: 'lavender', label: 'Lavender', h: 255, s: 24 },
]

// Optional wash laid over the page color. Uses the blog's own colors so it
// always matches the theme.
export const BG_STYLES = [
  { id: 'flat', label: 'Solid' },
  { id: 'glow', label: 'Glow' },
  { id: 'wash', label: 'Wash' },
  { id: 'fade', label: 'Fade' },
]

function bgImage(id, mode) {
  const a = mode === 'dark' ? 0.28 : 0.16
  switch (id) {
    case 'glow': return `radial-gradient(120% 70% at 50% 0%, rgb(var(--indigo-600) / ${a}), transparent 70%)`
    case 'wash': return `linear-gradient(155deg, rgb(var(--indigo-600) / ${a}), transparent 55%)`
    case 'fade': return 'linear-gradient(to bottom, rgb(var(--slate-900)), rgb(var(--slate-950)) 45%)'
    default: return undefined
  }
}

// `neutral` tints the background/surface/border scale (slate); `accent` is an
// ACCENTS id. Midnight is the original look.
export const PRESETS = [
  { id: 'midnight', label: 'Midnight', mode: 'dark', neutral: { h: 222, s: 30 }, accent: 'indigo', font: 'sans' },
  { id: 'coastal', label: 'Coastal', mode: 'dark', neutral: { h: 200, s: 32 }, accent: 'teal', font: 'sans' },
  { id: 'forest', label: 'Forest', mode: 'dark', neutral: { h: 150, s: 14 }, accent: 'emerald', font: 'serif' },
  { id: 'dusk', label: 'Rose dusk', mode: 'dark', neutral: { h: 330, s: 14 }, accent: 'rose', font: 'editorial' },
  { id: 'sunbaked', label: 'Sunbaked', mode: 'light', neutral: { h: 36, s: 30 }, accent: 'terracotta', font: 'serif' },
  { id: 'paper', label: 'Paper', mode: 'light', neutral: { h: 45, s: 12 }, accent: 'indigo', font: 'editorial' },
  { id: 'journal', label: 'Field journal', mode: 'light', neutral: { h: 90, s: 18 }, accent: 'emerald', font: 'journal' },
]

// Lightness (%) for each shade. Dark themes put the page at 950 and text at
// 50-300; light themes flip that so existing classes (bg-slate-950, text-slate-100…)
// keep working: 950 is the page, 50 is the ink.
const NEUTRAL_L = {
  dark: { 50: 96, 100: 92, 200: 85, 300: 75, 400: 62, 500: 46, 600: 32, 700: 22, 800: 15, 900: 10, 950: 6 },
  light: { 50: 9, 100: 13, 200: 19, 300: 29, 400: 40, 500: 52, 600: 70, 700: 82, 800: 88, 900: 97, 950: 93 },
}
// Accent shades are used as text, fills and borders, so light mode needs the
// 300/400 "text" shades dark enough to read on a pale background.
const ACCENT_L = {
  dark: { 50: 96, 100: 92, 200: 84, 300: 76, 400: 66, 500: 58, 600: 50, 700: 42, 800: 34, 900: 26, 950: 16 },
  light: { 50: 96, 100: 92, 200: 84, 300: 32, 400: 38, 500: 46, 600: 42, 700: 34, 800: 28, 900: 22, 950: 15 },
}

function hslToRgb(h, s, l) {
  s /= 100; l /= 100
  const k = n => (n + h / 30) % 12
  const a = s * Math.min(l, 1 - l)
  const f = n => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)))
  return [f(0), f(8), f(4)].map(v => Math.round(v * 255))
}

const find = (list, id) => list.find(x => x.id === id)

// Merge a stored theme with its preset defaults. Unknown ids fall back to
// Midnight so old or hand-edited data can't break rendering.
export function resolveTheme(theme) {
  const preset = find(PRESETS, theme?.preset) ?? PRESETS[0]
  const accent = find(ACCENTS, theme?.accent) ?? find(ACCENTS, preset.accent)
  const font = find(FONTS, theme?.font) ?? find(FONTS, preset.font)
  const mode = theme?.mode === 'light' || theme?.mode === 'dark' ? theme.mode : preset.mode
  const n = theme?.neutral
  const customNeutral = n && Number.isFinite(n.h) && Number.isFinite(n.s)
    ? { h: ((Math.round(n.h) % 360) + 360) % 360, s: Math.min(50, Math.max(0, Math.round(n.s))) }
    : null
  const bgStyle = find(BG_STYLES, theme?.bgStyle)?.id ?? 'flat'
  return { preset, accent, font, mode, neutral: customNeutral ?? preset.neutral, customNeutral: !!customNeutral, bgStyle }
}

// Inline style (CSS variables) for a blog wrapper. Returns undefined for the
// default look so the page is byte-for-byte what it was before theming existed.
export function themeStyle(theme) {
  const t = resolveTheme(theme)
  const isDefault = t.preset.id === 'midnight' && t.mode === 'dark' && t.accent.id === 'indigo' && t.font.id === 'sans'
    && !t.customNeutral && t.bgStyle === 'flat'
  if (isDefault) return undefined

  const vars = {}
  for (const shade of SHADES) {
    const n = t.neutral
    // Light themes keep the neutral fairly desaturated so text stays crisp.
    vars[`--slate-${shade}`] = hslToRgb(n.h, n.s, NEUTRAL_L[t.mode][shade]).join(' ')
    vars[`--indigo-${shade}`] = hslToRgb(t.accent.h, t.accent.s, ACCENT_L[t.mode][shade]).join(' ')
  }
  vars['--font-heading'] = t.font.heading
  vars['--font-body'] = t.font.body
  vars.fontFamily = t.font.body
  vars.colorScheme = t.mode
  const image = bgImage(t.bgStyle, t.mode)
  if (image) vars.backgroundImage = image
  return vars
}

// CSS color for a background swatch as it will look in the given mode.
export function swatchColor(neutral, mode) {
  return `rgb(${hslToRgb(neutral.h, neutral.s, NEUTRAL_L[mode][950]).join(' ')})`
}

// Compact description for UI ("Dark · Teal · Storybook").
export function describeTheme(theme) {
  const t = resolveTheme(theme)
  return `${t.mode === 'dark' ? 'Dark' : 'Light'} · ${t.accent.label} · ${t.font.label}`
}
