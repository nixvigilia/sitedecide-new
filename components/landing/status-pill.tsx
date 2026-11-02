type StatusPillProps = {
  label: string;
};

export function StatusPill({ label }: StatusPillProps) {
  return (
    <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[rgba(91,142,125,0.14)] border border-sage/20 text-xs text-sage-strong font-medium">
      <span className="relative flex h-2 w-2">
        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-sage opacity-75" />
        <span className="relative inline-flex rounded-full h-2 w-2 bg-sage" />
      </span>
      <span>{label}</span>
    </div>
  );
}
