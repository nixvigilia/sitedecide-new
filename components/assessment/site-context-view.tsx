import { formatDate, formatDateTime, formatDistance } from "@/lib/format";
import {
  CATEGORY_LABEL,
  developmentGroups,
  EVIDENCE_LABEL,
  hazardGroups,
  sourcesFor,
  STATUS_LABEL,
  TIER_LABEL,
} from "@/lib/site-context/report";
import type { ContextSource, Development, Hazard, SiteContext } from "@/lib/site-context/schema";
import { cn } from "@/lib/utils";

const STATUS_CLASS: Record<Development["status"], string> = {
  proposed: "bg-surface-container text-slate",
  announced: "bg-surface-container text-slate",
  approved: "bg-secondary-fixed text-on-secondary-fixed-variant",
  under_construction: "bg-tertiary-container text-on-tertiary-container",
  operational: "bg-primary-fixed text-on-primary-fixed-variant",
  delayed_or_suspended: "bg-error-container text-on-error-container",
  unknown: "bg-surface-container text-outline",
};

const LEVEL_CLASS: Record<string, string> = {
  high: "bg-error-container text-on-error-container",
  medium: "bg-secondary-fixed text-on-secondary-fixed-variant",
};

function Badge({ className, children }: { className: string; children: string }) {
  return <span className={cn("shrink-0 rounded px-1.5 py-0.5 text-xs font-semibold", className)}>{children}</span>;
}

function SourceLinks({ sources }: { sources: ContextSource[] }) {
  return (
    <ul className="flex flex-col gap-0.5 text-sm">
      {sources.map((source) => (
        <li key={source.id}>
          <a className="font-semibold text-primary hover:text-sky" href={source.url} rel="noreferrer" target="_blank">
            {source.title ?? source.provider}
          </a>
          <span className="text-outline">
            {" "}
            · {TIER_LABEL[source.tier]}
            {source.publishedAt ? ` · dated ${formatDate(source.publishedAt)}` : ""}
          </span>
        </li>
      ))}
    </ul>
  );
}

function Gaps({ context, layer }: { context: SiteContext; layer: "developments" | "hazards" }) {
  const gaps = context.gaps.filter((gap) => gap.layer === layer);
  if (gaps.length === 0) return null;
  return (
    <ul className="mt-2 list-disc pl-4 text-sm text-outline">
      {gaps.map((gap) => (
        <li key={gap.text}>{gap.text}</li>
      ))}
    </ul>
  );
}

function DevelopmentCard({ context, development }: { context: SiteContext; development: Development }) {
  const facts = [
    CATEGORY_LABEL[development.category],
    development.distanceMeters !== null ? `${formatDistance(development.distanceMeters)} from the site` : "Location not confirmed",
    development.expectedCompletion ? `Expected completion ${development.expectedCompletion}, as stated by the source` : null,
    development.actualCompletion ? `Completed ${development.actualCompletion}` : null,
    development.developerOrAgency ? `By ${development.developerOrAgency}` : null,
  ].filter(Boolean);
  return (
    <li className="flex flex-col gap-1 rounded-lg border border-primary/8 p-2.5 break-inside-avoid">
      <div className="flex items-start justify-between gap-2">
        <span className="font-semibold text-primary">{development.name}</span>
        <Badge className={STATUS_CLASS[development.status]}>{STATUS_LABEL[development.status]}</Badge>
      </div>
      <p className="text-sm text-outline">{facts.join(" · ")}</p>
      <p>
        <span className="font-semibold">Potential impact: </span>
        {development.businessRelevance}
      </p>
      <SourceLinks sources={sourcesFor(context, development.sourceIds)} />
      <p className="text-xs text-outline">
        Last checked {formatDateTime(development.lastVerifiedAt)} · {development.confidence} confidence
      </p>
    </li>
  );
}

export function DevelopmentOutlook({ context }: { context: SiteContext }) {
  const groups = developmentGroups(context);
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-outline">
        Projects within {formatDistance(context.radiusMeters)} of the site, and transport projects within{" "}
        {formatDistance(context.transportRadiusMeters)}. Research-based, retrieved {formatDateTime(context.retrievedAt)}.
        Announced and proposed projects may never be built. They are not proof of future customers.
      </p>
      {groups.length === 0 ? (
        <p>No nearby projects were found in the connected sources. That does not mean none are planned.</p>
      ) : (
        groups.map((group) => (
          <div className="flex flex-col gap-1.5" key={group.outlook}>
            <h5 className="font-semibold text-primary">
              {group.label} ({group.items.length})
            </h5>
            {group.outlook === "needs_verification" ? (
              <p className="text-sm text-outline">
                Old proposals with no recent evidence, delayed projects, or unclear statuses. Confirm with the
                developer or local authority before relying on them.
              </p>
            ) : null}
            <ul className="flex flex-col gap-2">
              {group.items.map((development) => (
                <DevelopmentCard context={context} development={development} key={development.id} />
              ))}
            </ul>
          </div>
        ))
      )}
      <Gaps context={context} layer="developments" />
    </div>
  );
}

function HazardRow({ context, hazard }: { context: SiteContext; hazard: Hazard }) {
  return (
    <li className="flex flex-col gap-1 border-t border-primary/6 pt-2 break-inside-avoid">
      <div className="flex items-start justify-between gap-2">
        <span className="font-semibold text-primary">{hazard.label}</span>
        <Badge className={LEVEL_CLASS[hazard.classification.toLowerCase()] ?? "bg-surface-container text-slate"}>
          {hazard.classification}
        </Badge>
      </div>
      <p className="text-sm text-outline">
        {EVIDENCE_LABEL[hazard.evidence]} · covers {hazard.coverage} · resolution {hazard.resolution}
      </p>
      <p>{hazard.businessNote}</p>
      {hazard.incidents.length > 0 ? (
        <ol className="flex flex-col gap-0.5 text-sm">
          {hazard.incidents.slice(0, 5).map((incident) => (
            <li className="flex justify-between gap-3" key={`${incident.occurredAt}-${incident.latitude}`}>
              <span className="truncate">
                {incident.magnitude !== null ? `M${incident.magnitude.toFixed(1)} · ` : ""}
                {formatDate(incident.occurredAt)} · {incident.label}
              </span>
              <span className="shrink-0 tabular-nums text-outline">{formatDistance(incident.distanceMeters)}</span>
            </li>
          ))}
        </ol>
      ) : null}
      <p className="text-sm text-outline">Limitation: {hazard.limitation}</p>
      <SourceLinks sources={sourcesFor(context, hazard.sourceIds)} />
    </li>
  );
}

export function EnvironmentalRisks({ context }: { context: SiteContext }) {
  const groups = hazardGroups(context);
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-outline">
        A real opportunity and a serious hazard can both be true. Retrieved{" "}
        {formatDateTime(context.retrievedAt)}
        {context.adminLabel ? ` for ${context.adminLabel}` : ""}.
      </p>
      {groups.length === 0 ? (
        <p>No hazard data was retrieved for this site. Check the official local hazard map.</p>
      ) : (
        groups.map((group) => (
          <div key={group.label}>
            <h5 className="font-semibold text-primary">{group.label}</h5>
            <ul className="mt-1 flex flex-col gap-2">
              {group.items.map((hazard) => (
                <HazardRow context={context} hazard={hazard} key={hazard.id} />
              ))}
            </ul>
          </div>
        ))
      )}
      <Gaps context={context} layer="hazards" />
    </div>
  );
}
