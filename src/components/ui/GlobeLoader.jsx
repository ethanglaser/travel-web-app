// Continents are drawn on a 100-wide strip that's duplicated side by side and
// slid left inside a circular clip, which reads as a rotating sphere.
const CONTINENTS = (
  <>
    <path d="M6 28c4-8 14-10 20-6 5 3 4 9 0 12-3 3-2 8-6 10-5 3-9-1-12-6-3-4-6-6-2-10z" />
    <path d="M24 56c5-3 10 0 11 5 1 6-2 13-6 16-4 2-6-3-6-8 0-5-3-10 1-13z" />
    <path d="M44 24c6-5 14-4 18 1 3 4 10 3 12 8 2 6-4 8-8 8-5 0-6 6-11 6-6 0-5-8-9-11-4-3-8-8-2-12z" />
    <path d="M50 52c6-2 12 1 13 7 1 7-3 14-8 15-5 0-8-6-8-12 0-5-2-8 3-10z" />
    <path d="M80 62c4-3 10-1 11 3 1 4-3 8-7 8-5 0-7-7-4-11z" />
  </>
)

export default function GlobeLoader() {
  return (
    <div className="fixed inset-0 bg-indigo-900 flex flex-col items-center justify-center z-50">
      <style>{`
        @keyframes globe-spin { from { transform: translateX(0); } to { transform: translateX(-100px); } }
        .globe-strip { animation: globe-spin 6s linear infinite; }
        @media (prefers-reduced-motion: reduce) { .globe-strip { animation-duration: 30s; } }
      `}</style>

      <svg viewBox="0 0 100 100" className="w-32 h-32 mb-6 drop-shadow-2xl" role="img" aria-label="Loading">
        <defs>
          <clipPath id="globe-clip"><circle cx="50" cy="50" r="46" /></clipPath>
          <radialGradient id="globe-ocean" cx="35%" cy="30%" r="80%">
            <stop offset="0%" stopColor="#60a5fa" />
            <stop offset="100%" stopColor="#3730a3" />
          </radialGradient>
          <radialGradient id="globe-shade" cx="35%" cy="30%" r="75%">
            <stop offset="55%" stopColor="#000" stopOpacity="0" />
            <stop offset="100%" stopColor="#000" stopOpacity="0.45" />
          </radialGradient>
        </defs>

        <circle cx="50" cy="50" r="46" fill="url(#globe-ocean)" />
        <g clipPath="url(#globe-clip)">
          <g className="globe-strip" fill="#4ade80" fillOpacity="0.85">
            {CONTINENTS}
            <g transform="translate(100 0)">{CONTINENTS}</g>
            <g transform="translate(200 0)">{CONTINENTS}</g>
          </g>
        </g>
        <circle cx="50" cy="50" r="46" fill="url(#globe-shade)" />
        <circle cx="50" cy="50" r="46" fill="none" stroke="#a5b4fc" strokeOpacity="0.35" strokeWidth="1" />
      </svg>

      <h1 className="text-white text-2xl font-bold tracking-wide">Spin the Globe</h1>
      <p className="text-indigo-300 text-sm mt-2">Loading your world…</p>
    </div>
  )
}
