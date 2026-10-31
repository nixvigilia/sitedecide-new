export function GeospatialPreviewCard() {
  return (
    <div className="w-full max-w-xl rounded-xl bg-[#131825]/90 backdrop-blur-md border border-[#222C3E] shadow-2xl overflow-hidden p-space-md flex flex-col gap-space-sm text-left">
      <div className="flex items-center justify-between pb-space-xs border-b border-[#1E293B] font-data-mono-sm text-data-mono-sm text-secondary">
        <div className="flex items-center gap-1.5">
          <span className="material-symbols-outlined text-[16px] text-primary-container">
            radar
          </span>
          <span className="text-text-primary/90 font-medium">
            GEOSPATIAL COORDINATES
          </span>
        </div>
        <span className="text-[#00E5FF] font-medium tracking-wider">
          LAT 37.7749° N // LNG -122.4194° W
        </span>
      </div>
      <div className="relative w-full h-40 rounded-lg bg-[#0C1019] border border-[#1C2436] overflow-hidden flex items-center justify-center">
        <svg
          className="absolute inset-0 w-full h-full opacity-45"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden
        >
          <defs>
            <pattern
              height="24"
              id="m-grid"
              patternUnits="userSpaceOnUse"
              width="24"
            >
              <path
                className="text-cyan-900/40"
                d="M 24 0 L 0 0 0 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="0.75"
              />
            </pattern>
          </defs>
          <rect fill="url(#m-grid)" height="100%" width="100%" />
          <polygon
            fill="#00e5ff"
            fillOpacity="0.08"
            points="140,25 320,35 410,110 270,145 90,115"
            stroke="#00e5ff"
            strokeDasharray="4 2"
            strokeWidth="1.5"
          />
          <polygon
            fill="#0284c7"
            fillOpacity="0.18"
            points="180,50 280,55 330,105 240,125 150,100"
            stroke="#38bdf8"
            strokeWidth="2"
          />
          <path
            d="M 20 85 Q 260 75 520 95"
            fill="none"
            opacity="0.45"
            stroke="#64748b"
            strokeLinecap="round"
            strokeWidth="2"
          />
          <circle
            cx="240"
            cy="85"
            fill="#00e5ff"
            r="5"
            stroke="#090D16"
            strokeWidth="2"
          />
          <circle
            className="animate-ping"
            cx="240"
            cy="85"
            fill="none"
            opacity="0.6"
            r="10"
            stroke="#00e5ff"
            strokeWidth="1.5"
          />
        </svg>
        <div className="relative z-10 bg-[#0F172A]/90 backdrop-blur-md px-space-md py-1.5 rounded-lg shadow-lg border border-[#00e5ff]/30 flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-primary-container animate-pulse shadow-[0_0_8px_#00e5ff]" />
          <span className="font-data-mono-sm text-data-mono-sm text-[#F1F5F9] font-medium tracking-tight">
            Catchment Isochrone &amp; Demographic Mapping
          </span>
        </div>
      </div>
      <div className="pt-space-xs font-data-mono-sm text-data-mono-sm text-text-muted flex items-center justify-between border-t border-[#1C2436]/50">
        <span>Isochrone Multi-Factor Engine</span>
        <span className="text-cyan-400/80">Release Horizon 2025</span>
      </div>
    </div>
  );
}
