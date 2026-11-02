export function GeospatialPreviewCard() {
  return (
    <div className="w-full max-w-xl rounded-xl bg-white border border-primary/6 shadow-level-1 overflow-hidden p-5 flex flex-col gap-4 text-left transition-all hover:shadow-level-2">
      <div className="flex items-center justify-between pb-3 border-b border-primary/6">
        <div className="flex items-center gap-2">
          <span className="w-7 h-7 rounded-md bg-secondary-fixed text-sky flex items-center justify-center">
            <span className="material-symbols-outlined text-[18px]">
              storefront
            </span>
          </span>
          <div>
            <h3 className="text-xs font-bold text-primary">
              Retail & Storefront Finder
            </h3>
            <p className="text-[11px] text-slate">
              Neighborhood Foot Traffic & Community Demographics
            </p>
          </div>
        </div>
        <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-sage-strong bg-[rgba(91,142,125,0.14)] px-2.5 py-1 rounded-full">
          <span className="material-symbols-outlined text-[14px]">verified</span>
          94% Match
        </span>
      </div>
      <div className="relative w-full h-48 rounded-lg bg-surface-container-low border border-primary/6 overflow-hidden">
        <div className="absolute inset-0 bg-[linear-gradient(to_right,rgba(71,85,105,0.1)_1px,transparent_1px),linear-gradient(to_bottom,rgba(71,85,105,0.1)_1px,transparent_1px)] bg-[size:28px_28px]" />
        <div className="absolute left-1/4 top-0 bottom-0 w-7 bg-amber-50/60 border-x border-amber-200/30" />
        <div className="absolute top-1/2 left-0 right-0 h-6 bg-outline-variant/40 -translate-y-1/2" />
        <div className="absolute top-6 left-12 right-24 h-24 rounded-xl bg-sky/10 border-2 border-dashed border-sky/50" />
        <div className="absolute top-12 left-1/2 -translate-x-1/2 flex flex-col items-center z-10">
          <div className="px-3 py-1.5 rounded-full bg-white shadow-level-1 border border-primary/8 flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-sage ring-4 ring-[rgba(91,142,125,0.2)]" />
            <span className="text-xs font-bold text-primary">
              Your Next Storefront
            </span>
          </div>
          <div className="w-0.5 h-5 bg-sage" />
          <div className="w-2 h-2 rounded-full bg-sage-strong" />
        </div>
        <div className="absolute bottom-3 left-4 bg-white/95 backdrop-blur-sm px-2.5 py-1 rounded-md border border-primary/8 shadow-level-1 flex items-center gap-1.5 text-[11px] text-slate font-medium">
          <span className="material-symbols-outlined text-amber-500 text-[15px]">
            directions_walk
          </span>
          <span>High Foot Traffic Street</span>
        </div>
        <div className="absolute top-3 right-4 bg-white/95 backdrop-blur-sm px-2.5 py-1 rounded-md border border-primary/8 shadow-level-1 flex items-center gap-1.5 text-[11px] text-slate font-medium">
          <span className="material-symbols-outlined text-sky text-[15px]">
            groups
          </span>
          <span>3,200+ Daily Shoppers</span>
        </div>
      </div>
      <div className="grid grid-cols-3 gap-2 pt-1">
        <div className="p-2.5 rounded-lg bg-surface-container-low border border-primary/6 text-center">
          <div className="text-slate text-[11px]">Customer Reach</div>
          <div className="text-xs sm:text-sm font-bold text-primary mt-0.5">
            10-Min Walk
          </div>
        </div>
        <div className="p-2.5 rounded-lg bg-surface-container-low border border-primary/6 text-center">
          <div className="text-slate text-[11px]">Nearby Competitors</div>
          <div className="text-xs sm:text-sm font-bold text-primary mt-0.5">
            Low Saturation
          </div>
        </div>
        <div className="p-2.5 rounded-lg bg-surface-container-low border border-primary/6 text-center">
          <div className="text-slate text-[11px]">Avg Spending Power</div>
          <div className="text-xs sm:text-sm font-bold text-sage mt-0.5">
            High (Above Avg)
          </div>
        </div>
      </div>
    </div>
  );
}
