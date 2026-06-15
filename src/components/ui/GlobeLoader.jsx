export default function GlobeLoader() {
  return (
    <div className="fixed inset-0 bg-indigo-900 flex flex-col items-center justify-center z-50">
      <div className="relative w-32 h-32 mb-6">
        {/* Globe sphere */}
        <div className="w-32 h-32 rounded-full bg-gradient-to-br from-blue-400 to-indigo-600 shadow-2xl relative overflow-hidden animate-pulse">
          {/* Latitude lines */}
          <div className="absolute inset-0">
            {[25, 50, 75].map(top => (
              <div
                key={top}
                className="absolute left-0 right-0 border-t border-blue-300/30"
                style={{ top: `${top}%` }}
              />
            ))}
          </div>
          {/* Longitude lines (animated) */}
          <div className="absolute inset-0 animate-spin" style={{ animationDuration: '3s' }}>
            {[0, 33, 66].map(left => (
              <div
                key={left}
                className="absolute top-0 bottom-0 border-l border-blue-300/20"
                style={{ left: `${left}%` }}
              />
            ))}
          </div>
          {/* Continents (simplified blobs) */}
          <div className="absolute top-[20%] left-[15%] w-[30%] h-[25%] bg-green-400/60 rounded-full blur-sm" />
          <div className="absolute top-[30%] left-[50%] w-[35%] h-[30%] bg-green-500/60 rounded-full blur-sm" />
          <div className="absolute top-[55%] left-[20%] w-[20%] h-[20%] bg-green-400/50 rounded-full blur-sm" />
        </div>
        {/* Orbit ring */}
        <div
          className="absolute inset-[-12px] rounded-full border-2 border-indigo-400/30 animate-spin"
          style={{ animationDuration: '4s' }}
        />
      </div>
      <h1 className="text-white text-2xl font-bold tracking-wide">Wandermap</h1>
      <p className="text-indigo-300 text-sm mt-2">Loading your world…</p>
    </div>
  )
}
