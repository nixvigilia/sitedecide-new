import { APP_TIME_ZONE, APP_TIME_ZONE_LABEL } from "@/lib/time";

export function formatTimestamp(value: Date) {
  return `${new Intl.DateTimeFormat("en", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: APP_TIME_ZONE,
  }).format(value)} ${APP_TIME_ZONE_LABEL}`;
}

export function toneClass(value: string) {
  if (value === "critical" || value === "fatal" || value === "high" || value === "error") {
    return "font-semibold text-error";
  }
  if (value === "medium" || value === "warn") return "font-semibold text-secondary";
  return "text-outline";
}

export function MetadataBlock({ value }: { value: unknown }) {
  return (
    <pre className="overflow-x-auto rounded-lg bg-surface-container-low p-3 text-xs leading-5 text-primary">
      {JSON.stringify(value ?? {}, null, 2)}
    </pre>
  );
}
