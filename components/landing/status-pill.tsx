type StatusPillProps = {
  label: string;
  dotClassName?: string;
  glowClassName?: string;
  labelClassName?: string;
};

export function StatusPill({
  label,
  dotClassName = "bg-primary-container shadow-[0_0_6px_#00e5ff]",
  glowClassName = "bg-primary-container",
  labelClassName = "text-text-primary/90 font-medium",
}: StatusPillProps) {
  return (
    <div className="inline-flex items-center gap-space-xs px-space-sm py-1 rounded-full bg-[#111927] border border-[#222F46] text-text-secondary font-data-mono-sm text-data-mono-sm shadow-inner">
      <span className="relative flex h-2 w-2">
        <span
          className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-75 ${glowClassName}`}
        />
        <span
          className={`relative inline-flex rounded-full h-2 w-2 ${dotClassName}`}
        />
      </span>
      <span className={labelClassName}>{label}</span>
    </div>
  );
}
