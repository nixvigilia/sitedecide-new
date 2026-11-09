import Image from "next/image";
import Link from "next/link";

const briefLines = [
  { icon: "verified", label: "What's good about this location", text: "Nearby places that could bring people past the door." },
  { icon: "warning", label: "Possible problems", text: "Named competitors, with distance, kept in view." },
  { icon: "help", label: "What remains uncertain", text: "Demand and operating status are not established by listings alone." },
] as const;

export function WorkspacePreview() {
  return (
    <div
      className="relative mt-24 w-full max-w-5xl rounded-[2rem] bg-[#020617] p-2 text-left shadow-[0_30px_80px_rgba(0,0,0,0.65)] sm:p-4"
    >
      <div className="flex items-center justify-between gap-3 border-b border-[#475569]/40 px-2 pb-2">
        <div className="flex min-w-0 items-center gap-2">
          <span className="size-3 shrink-0 rounded-full bg-[#ffb4ab]/70" />
          <span className="size-3 shrink-0 rounded-full bg-[#cbd5e1]/70" />
          <span className="size-3 shrink-0 rounded-full bg-[#3b66f5]/70" />
          <span className="ml-2 truncate text-[13px] leading-[18px] font-semibold text-[#cbd5e1]">
            sitedecide.com/dashboard
          </span>
        </div>
        <span className="shrink-0 rounded-full bg-[#334155] px-2 py-0.5 text-[11px] leading-[14px] font-bold tracking-[0.06em] text-[#3b66f5]">
          EXAMPLE
        </span>
      </div>

      <div className="grid grid-cols-1 items-stretch gap-2 pt-2 lg:grid-cols-12">
        <div className="flex flex-col gap-2 lg:col-span-5">
          <div className="space-y-2 rounded-2xl bg-[#1e293b] p-4">
            <div className="flex items-center justify-between gap-3">
              <span className="text-[11px] leading-[14px] font-bold tracking-[0.06em] text-[#3b66f5] uppercase">
                Business location
              </span>
              <span className="text-[13px] leading-[18px] font-semibold text-[#cbd5e1]">Sample site</span>
            </div>
            <div className="flex items-center gap-3 rounded-2xl bg-[#334155] px-4 py-2">
              <span className="material-symbols-outlined text-[20px] text-[#3b66f5]">location_on</span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[13px] leading-[18px] font-semibold text-[#f8fafc]">The address you choose</p>
                <p className="text-[12px] leading-[18px] text-[#cbd5e1]">Specialty coffee · example reading</p>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2 pt-1">
              <div className="rounded-2xl bg-[#1e293b] p-2">
                <span className="block text-[12px] leading-[18px] text-[#cbd5e1]">Competitors</span>
                <span className="text-[20px] leading-7 font-bold text-[#f8fafc]">Named</span>
              </div>
              <div className="rounded-2xl bg-[#1e293b] p-2">
                <span className="block text-[12px] leading-[18px] text-[#cbd5e1]">Within reach</span>
                <span className="text-[20px] leading-7 font-bold text-[#f8fafc]">10 min</span>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between gap-3 rounded-2xl bg-gradient-to-br from-[#1e293b] to-[#334155] p-4">
            <div>
              <span className="text-[11px] leading-[14px] font-bold tracking-[0.06em] text-[#cbd5e1] uppercase">
                Location report
              </span>
              <h3 className="text-[28px] leading-9 font-semibold tracking-[-0.015em] text-[#f8fafc]">
                Worth considering — demand is not established
              </h3>
              <p className="text-[12px] leading-[18px] text-[#3b66f5]">What we think about this location</p>
            </div>
            <div className="flex size-16 shrink-0 items-center justify-center rounded-full bg-[#3b66f5]/20">
              <span className="material-symbols-outlined text-[36px] text-[#3b66f5]">verified</span>
            </div>
          </div>

          <div className="space-y-2 rounded-2xl bg-[#1e293b] p-4">
            {briefLines.map((line) => (
              <div className="flex items-start gap-2" key={line.label}>
                <span className="material-symbols-outlined mt-0.5 text-[18px] text-[#3b66f5]">{line.icon}</span>
                <div>
                  <p className="text-[13px] leading-[18px] font-semibold text-[#f8fafc]">{line.label}</p>
                  <p className="text-[12px] leading-[18px] text-[#cbd5e1]">{line.text}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="flex h-full flex-col gap-2 lg:col-span-7">
          <div className="relative min-h-[340px] flex-1 overflow-hidden rounded-2xl bg-[#334155] shadow-inner">
            <Image
              alt="A candidate site on the map with nearby businesses and a walking study area"
              className="object-cover object-center"
              fill
              priority
              quality={60}
              sizes="(max-width: 1023px) 92vw, 560px"
              src="/sitedecide-isochrone-homepage.png"
            />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#020617]/80 via-transparent to-[#020617]/30" />
            <div className="absolute top-2 left-2 flex flex-wrap items-center gap-1">
              <span className="rounded-full bg-[#020617]/90 px-2 py-1 text-[11px] leading-[14px] font-bold tracking-[0.06em] text-[#f8fafc] backdrop-blur-md">
                10-min walk area
              </span>
              <span className="flex items-center gap-1 rounded-full bg-[#3b66f5]/90 px-2 py-1 text-[11px] leading-[14px] font-bold tracking-[0.06em] text-[#ffffff]">
                <span className="size-1.5 rounded-full bg-[#ffffff]" />
                Nearby places
              </span>
            </div>
            <div className="absolute top-1/2 left-1/2 flex max-w-xs -translate-x-1/2 -translate-y-1/2 items-center gap-2 rounded-[2rem] bg-[#020617]/95 p-2 shadow-2xl backdrop-blur-md">
              <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-[#3b66f5]">
                <span className="material-symbols-outlined text-[20px] text-[#ffffff]">storefront</span>
              </div>
              <div className="min-w-0">
                <p className="truncate text-[13px] leading-[18px] font-semibold text-[#f8fafc]">Your location</p>
                <p className="text-[12px] leading-[18px] text-[#cbd5e1]">Nearby competitors, named on the map</p>
              </div>
            </div>
            <div className="absolute right-2 bottom-2 left-2 flex flex-wrap justify-end gap-1">
              <span className="rounded-lg bg-[#1e293b]/90 px-2 py-1 text-[12px] leading-[18px] text-[#f8fafc]">Walking area when available</span>
              <span className="rounded-lg bg-[#1e293b]/90 px-2 py-1 text-[12px] leading-[18px] text-[#f8fafc]">Counts at 500 m, 1 km, 3 km</span>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            {[
              ["Direct competitors", "Named, with distance"],
              ["People figures", "Source and geography"],
              ["Saved report", "Print from the report"],
            ].map(([label, value]) => (
              <div className="space-y-2 rounded-2xl bg-[#1e293b] p-4 text-center" key={label}>
                <span className="block text-[12px] leading-[18px] text-[#cbd5e1]">{label}</span>
                <span className="text-[16px] leading-6 font-bold text-[#f8fafc]">{value}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="px-2 pt-3 pb-1 text-right">
        <Link className="inline-flex items-center gap-1 text-[13px] font-semibold text-[#3b66f5] hover:underline" href="/dashboard/chat">
          Analyze your address
          <span className="material-symbols-outlined text-[16px]">arrow_forward</span>
        </Link>
      </div>
    </div>
  );
}
