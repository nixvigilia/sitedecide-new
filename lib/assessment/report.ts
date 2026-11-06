/**
 * Deterministic presentation rules for a saved assessment. Nothing here
 * changes a score or the stored payload, and nothing calls a model, so old
 * saved reports render with the same caveats as new ones.
 */

import type {
  AssessmentDimension,
  AssessmentFinding,
  EvidenceKind,
  PlaceGroup,
  SiteAssessment,
} from "@/lib/assessment/schema";
import { getAnalysisTemplate } from "@/lib/assessment/templates";

export const EVIDENCE_LABEL: Record<EvidenceKind, string> = {
  verified: "Observed",
  estimated: "Estimated",
  interpretation: "Interpretation",
  insufficient: "Insufficient data",
};

/** Dimensions explained in the people and market section instead of the metrics list. */
export const PEOPLE_AND_MARKET: AssessmentDimension["id"][] = ["people", "market"];

const LIGHT_COMPETITION_PREFIX = "Competition is light";
const ENVIRONMENT_PATTERN = /\b(flood|waterway|river|zoning|parking|road access)\b/i;

export function competitionIsProvisional(assessment: SiteAssessment) {
  return assessment.direct.retrieved && assessment.direct.capped;
}

export function competitionCaveat(assessment: SiteAssessment): string | null {
  if (!competitionIsProvisional(assessment)) return null;
  return `At least ${assessment.direct.returned} competitors were listed. Because the listing reached its result limit, additional competitors may exist.`;
}

/** Findings the evidence supports. Older saved reports may call capped competition light. */
export function visibleFindings(assessment: SiteAssessment): AssessmentFinding[] {
  const provisional = competitionIsProvisional(assessment);
  return assessment.findings.filter(
    (finding) => !(provisional && finding.kind === "strength" && finding.text.startsWith(LIGHT_COMPETITION_PREFIX)),
  );
}

export function environmentalFindings(findings: AssessmentFinding[]) {
  return findings.filter((finding) => ENVIRONMENT_PATTERN.test(finding.text));
}

/** Returned listings. A capped search is a minimum, not the number of businesses that exist. */
export function observedCountText(group: PlaceGroup) {
  if (!group.retrieved) return "Not retrieved";
  return group.capped ? `At least ${group.returned} listed` : `${group.returned} listed`;
}

export function bandText(group: PlaceGroup, radius: number) {
  const band = group.bands.find((item) => item.radiusMeters === radius);
  if (!band) return "—";
  return band.atLeast ? `≥${band.count}` : String(band.count);
}

export type AmenityStatus = {
  key: string;
  label: string;
  count: string;
  complete: boolean;
  target: number | null;
  targetMet: boolean | null;
};

/** Count completeness and target achievement within 1 km, kept separate from the score. */
export function amenityStatuses(assessment: SiteAssessment): AmenityStatus[] {
  const targets = new Map(
    getAnalysisTemplate(assessment.templateId).demand.map((generator) => [generator.id, generator.target]),
  );
  return assessment.demand
    .filter((group) => group.retrieved)
    .map((group) => {
      const band = group.bands.find((item) => item.radiusMeters === 1_000);
      const target = targets.get(group.key) ?? null;
      return {
        key: group.key,
        label: group.label,
        count: bandText(group, 1_000),
        complete: band ? !band.atLeast : false,
        target,
        targetMet: band && target !== null ? band.count >= target : null,
      };
    });
}

/** What each stored source contributed, matched only by sourceId. */
export function sourceUsage(assessment: SiteAssessment): Map<string, string[]> {
  const usage = new Map<string, string[]>(assessment.sources.map((source) => [source.id, []]));
  const add = (sourceId: string, item: string) => usage.get(sourceId)?.push(item);

  const groups: [PlaceGroup, string][] = [
    [assessment.direct, "Direct competitors"],
    ...assessment.indirect.map((group): [PlaceGroup, string] => [group, "Indirect competitors"]),
    ...assessment.demand.map((group): [PlaceGroup, string] => [group, "Nearby places"]),
    [assessment.transit, "Transit stops"],
  ];
  for (const [group, role] of groups) {
    if (group.retrieved) add(group.sourceId, `${role}: ${group.label.toLowerCase()}`);
  }
  for (const area of assessment.travel) {
    add(area.sourceId, `${area.minutes}-minute ${area.profile === "walking" ? "walk" : area.profile === "driving" ? "drive" : "bike ride"} area`);
  }
  return usage;
}

/** Evidence the adviser may read. Scores and score formulas stay off this payload. */
export function assessmentForAdviser(assessment: SiteAssessment) {
  return {
    templateLabel: assessment.templateLabel,
    site: assessment.site,
    computedAt: assessment.computedAt,
    direct: assessment.direct,
    indirect: assessment.indirect,
    demand: assessment.demand,
    transit: assessment.transit,
    transitWithinWalk: assessment.transitWithinWalk,
    travel: assessment.travel.map(({ score: _score, ...area }) => area),
    sources: assessment.sources,
    listingNote: competitionCaveat(assessment),
  };
}

/** A short reading assembled from stored findings. It does not mention scores. */
export function executiveSummary(assessment: SiteAssessment): string[] {
  const findings = visibleFindings(assessment);
  const lines = [`Location evidence for a ${assessment.templateLabel.toLowerCase()} at ${assessment.site.label}.`];
  const caveat = competitionCaveat(assessment);
  if (caveat) lines.push(caveat);
  const strength = findings.find((finding) => finding.kind === "strength");
  const risk = findings.find((finding) => finding.kind === "risk");
  if (strength) lines.push(strength.text);
  if (risk) lines.push(risk.text);
  return lines;
}
