/**
 * Business-specific reading of stored evidence. It does not score the site
 * and it does not call a model. The report and the adviser share this result.
 */

import { demographicsLookupFailed, type DemographicsResearch } from "@/lib/ai/schemas/research-finding";
import { marketLookupFailed, type MarketOpportunityResearch } from "@/lib/ai/schemas/market-opportunity";
import { ASSESSMENT_TEMPLATE_REVISION, getAnalysisTemplate, type AnalysisTemplate } from "@/lib/assessment/templates";
import type { SiteAssessment } from "@/lib/assessment/schema";
import { competitionCaveat, observedCountText } from "@/lib/assessment/report";
import { METHODOLOGY_VERSION } from "@/lib/assessment/methodology";
import { SITE_CONTEXT_VERSION, type SiteContext } from "@/lib/site-context/schema";
import { withArticle } from "@/lib/utils";

export const SUITABILITY_RULE_VERSION = "2026.11-2";

export type SuitabilityStatus =
  | "promising_indicators"
  | "mixed_indicators"
  | "significant_concerns"
  | "insufficient_evidence";

export type ResearchRunState = "current" | "not_performed" | "failed" | "no_reliable_findings" | "older_methodology";

export type SuitabilityItem = {
  id: string;
  tone: "positive" | "concern" | "insufficient" | "validate";
  /** When false, the item is context and cannot by itself produce a promising status. */
  supportsStatus: boolean;
  text: string;
  why: string;
  findingIds: string[];
};

export type SuitabilityRecommendation = {
  id: string;
  text: string;
  /** Section id the report can scroll to. */
  target: string;
};

export type SuitabilityResult = {
  ruleVersion: string;
  businessId: string;
  rulesAvailable: boolean;
  status: SuitabilityStatus;
  statusLabel: string;
  statusReasons: string[];
  positives: SuitabilityItem[];
  concerns: SuitabilityItem[];
  insufficient: SuitabilityItem[];
  validate: SuitabilityItem[];
  recommendations: SuitabilityRecommendation[];
  outdatedAssessment: boolean;
  research: {
    demographics: ResearchRunState;
    market: ResearchRunState;
    siteContext: ResearchRunState;
  };
};

const STATUS_LABEL: Record<SuitabilityStatus, string> = {
  promising_indicators: "Evidence supports a closer look",
  mixed_indicators: "Potential, but demand is not established",
  significant_concerns: "Serious risks in the available evidence",
  insufficient_evidence: "Not enough evidence yet",
};

/** Reach ratio that previously mapped to an accessibility score of about 60. Kept off the page. */
const OPEN_REACH = 0.36;
/** Reach ratio that previously mapped to an accessibility score under 40. */
const TIGHT_REACH = 0.24;

const LOCAL_DEMAND = new Set(["consumer_demand", "local_economy", "industry_trend", "commercial_development"]);
const HOTEL_DEMAND = new Set(["visitor_arrivals", "tourism", "accommodation_supply"]);
const listFormat = new Intl.ListFormat("en", { style: "long", type: "conjunction" });

type Evidence = {
  assessment: SiteAssessment;
  demographics: DemographicsResearch | null;
  market: MarketOpportunityResearch | null;
  siteContext: SiteContext | null;
};

type Draft = {
  positives: SuitabilityItem[];
  concerns: SuitabilityItem[];
  insufficient: SuitabilityItem[];
  validate: SuitabilityItem[];
  recommendations: SuitabilityRecommendation[];
  demandSupported: boolean;
};

function item(
  id: string,
  tone: SuitabilityItem["tone"],
  text: string,
  why: string,
  supportsStatus = true,
  findingIds: string[] = [id],
): SuitabilityItem {
  return { id, tone, supportsStatus, text, why, findingIds };
}

function researchState(
  value: { findings?: readonly unknown[]; gaps?: readonly string[] } | null,
  failed: boolean,
): ResearchRunState {
  if (!value) return "not_performed";
  if (failed) return "failed";
  if ((value.findings?.length ?? 0) === 0) return "no_reliable_findings";
  return "current";
}

function siteContextState(context: SiteContext | null): ResearchRunState {
  if (!context) return "not_performed";
  const failed = context.gaps.some((gap) => /could not be reached|did not finish/i.test(gap.text));
  if (failed && context.developments.length === 0 && context.hazards.length === 0) return "failed";
  if (context.version !== SITE_CONTEXT_VERSION) return "older_methodology";
  return "current";
}

function accessItems(assessment: SiteAssessment, walkMatters: boolean) {
  const positives: SuitabilityItem[] = [];
  const concerns: SuitabilityItem[] = [];
  const walk = assessment.travel.find((area) => area.profile === "walking");
  const drive = assessment.travel.find((area) => area.profile === "driving");
  if (walk && walk.reachRatio >= OPEN_REACH) {
    positives.push(
      item(
        "access-walk",
        "positive",
        `A ${walk.minutes}-minute walk covers a wide area around the site.`,
        "Customers may be able to reach the location on foot. That does not show they will.",
        false,
        ["accessibility"],
      ),
    );
  } else if (walk && walk.reachRatio < TIGHT_REACH && walkMatters) {
    concerns.push(
      item(
        "access-walk-tight",
        "concern",
        `A ${walk.minutes}-minute walk covers little of the surrounding area.`,
        "Many customers may find the site hard to reach on foot. A small walking area limits who can arrive without a vehicle. Street conditions themselves are not in this assessment.",
        true,
        ["accessibility"],
      ),
    );
  }
  if (drive && drive.reachRatio >= OPEN_REACH) {
    positives.push(
      item(
        "access-drive",
        "positive",
        `A ${drive.minutes}-minute drive reaches the surrounding roads.`,
        "Road access may make the location easier to reach. Heavy traffic does not necessarily mean walk-in customers.",
        false,
        ["accessibility"],
      ),
    );
  }
  return { positives, concerns };
}

function competitionItem(assessment: SiteAssessment, template: AnalysisTemplate, hotel: boolean): SuitabilityItem {
  if (!assessment.direct.retrieved) {
    return item(
      "competition-missing",
      "insufficient",
      `Nearby ${template.plural} could not be listed.`,
      "A failed listing is not a finding that there are no competitors.",
      false,
    );
  }
  if (assessment.direct.returned === 0 && !assessment.direct.capped) {
    return item(
      "competition-none",
      "concern",
      `No ${template.plural} were listed nearby.`,
      "Few competitors can mean an opening, or it can mean little demand. It is not proof of either.",
      false,
      ["competition"],
    );
  }
  const caveat = competitionCaveat(assessment);
  const indirect = assessment.indirect
    .filter((group) => group.retrieved && group.returned > 0)
    .map((group) => group.label.toLowerCase());
  const similar =
    indirect.length > 0
      ? ` Similar businesses (${listFormat.format(indirect)}) are listed separately and may serve a different customer.`
      : "";
  const cap = caveat ? ` ${caveat}` : "";
  const count = observedCountText(assessment.direct);
  return item(
    hotel ? "hotel-competition" : "competition-listed",
    "concern",
    hotel ? `${count} as hotels.${similar}${cap}` : `${count} nearby as ${template.plural}.${similar}${cap}`,
    hotel
      ? "Category labels are not a competitive set. Compare rates, star level, and who each property serves. Many hotels can still mean people already stay in the area."
      : "They may already serve the same customers. A listing does not show whether they are busy, or whether there is still room to differentiate.",
    false,
    ["competition"],
  );
}

function nearbyActivity(assessment: SiteAssessment, template: AnalysisTemplate): SuitabilityItem | null {
  const listed = assessment.demand.filter((group) => group.retrieved && group.returned > 0);
  if (listed.length === 0) return null;
  return item(
    "nearby-activity",
    "positive",
    `${listFormat.format(listed.map((group) => group.label.toLowerCase()))} were listed nearby.`,
    `They may mean local activity around ${withArticle(template.label.toLowerCase())}. A listing is not proof people will become customers.`,
    false,
    ["amenities"],
  );
}

function areaContext(input: Evidence) {
  const positives: SuitabilityItem[] = [];
  const people = input.demographics?.findings ?? [];
  if (people.length > 0) {
    const first = people[0];
    positives.push(
      item(
        "people-context",
        "positive",
        first.finding,
        `This figure covers ${first.geography.name}, a ${first.geography.level.replaceAll("_", " ")}. It is not the number of customers who can reach this site.`,
        false,
        people.map((finding) => finding.id),
      ),
    );
  }
  const upcoming = (input.siteContext?.developments ?? []).filter((development) => development.outlook === "upcoming");
  if (upcoming.length > 0) {
    positives.push(
      item(
        "developments",
        "positive",
        `${upcoming.length} nearby project${upcoming.length === 1 ? " is" : "s are"} planned or underway.`,
        "Proposed projects may never be built. They can change who comes here, and they are not proof of demand.",
        false,
        upcoming.map((development) => development.id),
      ),
    );
  }
  return positives;
}

function localRecommendations(template: AnalysisTemplate): SuitabilityRecommendation[] {
  const named = template.label.toLowerCase();
  return [
    {
      id: "rec-visit",
      text: `Observed customer traffic for a ${named} has not been established. Listings and travel areas do not show who actually comes at the hours this business would operate.`,
      target: "area",
    },
    {
      id: "rec-competitors",
      text: `Directory listings do not show whether nearby ${template.plural} are open, how they are priced, or how busy they are.`,
      target: "area",
    },
    {
      id: "rec-costs",
      text: "Rent and operating costs for this address are not in the available information, so the assessment cannot say whether the location is affordable.",
      target: "opportunity",
    },
    {
      id: "rec-customers",
      text: "Willingness to visit has not been established. Population and nearby activity describe the area, not confirmed customers.",
      target: "customers",
    },
  ];
}

function localEvidence(input: Evidence, template: AnalysisTemplate): Draft {
  const positives: SuitabilityItem[] = [];
  const concerns: SuitabilityItem[] = [];
  const insufficient: SuitabilityItem[] = [];
  const validate: SuitabilityItem[] = [];

  const demandFindings = (input.market?.findings ?? []).filter((finding) => LOCAL_DEMAND.has(finding.category));
  const threats = (input.market?.findings ?? []).filter((finding) => finding.category === "threat");
  if (demandFindings.length > 0) {
    positives.push(
      item(
        "local-demand",
        "positive",
        demandFindings[0].finding,
        "This is published context about the wider market. It does not prove this address will attract customers.",
        true,
        demandFindings.map((finding) => finding.id),
      ),
    );
  } else if (input.market && input.market.outcome === "failed") {
    insufficient.push(
      item(
        "market-failed",
        "insufficient",
        "Market research did not finish.",
        "A failed lookup is not a finding that demand is absent.",
      ),
    );
  } else {
    insufficient.push(
      item(
        "demand-missing",
        "insufficient",
        `Actual demand for ${template.plural} in this immediate area.`,
        "Nearby homes, offices, and other businesses do not establish that people want this business here.",
      ),
    );
  }
  for (const threat of threats) {
    concerns.push(
      item(
        `market-threat-${threat.id}`,
        "concern",
        threat.finding,
        "This is a published concern about the wider market, not a measurement of this address.",
        true,
        [threat.id],
      ),
    );
  }

  const activity = nearbyActivity(input.assessment, template);
  if (activity) positives.push(activity);
  const access = accessItems(input.assessment, (template.travelWeights.walking ?? 0) >= 0.6);
  positives.push(...access.positives);
  concerns.push(...access.concerns);
  const competition = competitionItem(input.assessment, template, false);
  if (competition.tone === "concern") concerns.push(competition);
  else insufficient.push(competition);
  positives.push(...areaContext(input));

  insufficient.push(
    item(
      "spending-unknown",
      "insufficient",
      "Customer spending habits and willingness to pay.",
      "Nothing retrieved here shows what people would pay.",
      false,
    ),
    item(
      "performance-unknown",
      "insufficient",
      "Whether nearby competitors are performing well.",
      "A listing shows that a business exists. It does not show that the business is busy or profitable.",
      false,
    ),
  );

  return {
    positives,
    concerns,
    insufficient,
    validate,
    recommendations: localRecommendations(template),
    demandSupported: demandFindings.length > 0,
  };
}

function hotelEvidence(input: Evidence, template: AnalysisTemplate): Draft {
  const positives: SuitabilityItem[] = [];
  const concerns: SuitabilityItem[] = [];
  const insufficient: SuitabilityItem[] = [];
  const validate: SuitabilityItem[] = [];

  const demandFindings = (input.market?.findings ?? []).filter((finding) => HOTEL_DEMAND.has(finding.category));
  if (demandFindings.length > 0) {
    positives.push(
      item(
        "hotel-visitor-evidence",
        "positive",
        demandFindings[0].finding,
        "Visitor or accommodation figures can speak to hotel demand. They still do not prove this site will succeed.",
        true,
        demandFindings.map((finding) => finding.id),
      ),
    );
  } else if (input.market && input.market.outcome === "failed") {
    insufficient.push(
      item(
        "hotel-market-failed",
        "insufficient",
        "Market research did not finish.",
        "A failed lookup is not a finding that hotel demand is absent.",
      ),
    );
  } else {
    insufficient.push(
      item(
        "hotel-demand-missing",
        "insufficient",
        "No checked visitor, tourism, or room-supply figure is available for this place.",
        "Residential population, nearby offices, apartments, schools, and a count of businesses do not establish hotel demand.",
      ),
    );
  }

  const access = accessItems(input.assessment, false);
  positives.push(
    ...access.positives.map((entry) => ({
      ...entry,
      why: "Access helps guests who already intend to stay. It does not show that people want a hotel here.",
    })),
  );
  concerns.push(...access.concerns);
  const competition = competitionItem(input.assessment, template, true);
  if (competition.tone === "concern") concerns.push(competition);
  else insufficient.push(competition);
  positives.push(...areaContext(input));

  if (input.assessment.demand.some((group) => group.categoryIds.includes("office"))) {
    insufficient.push(
      item(
        "hotel-old-demand",
        "insufficient",
        "This saved assessment searched offices, homes, or schools as nearby places.",
        "Those places do not establish hotel demand. Run the assessment again to use the hotel template.",
        false,
      ),
    );
  }

  insufficient.push(
    item(
      "hotel-performance",
      "insufficient",
      "Whether nearby hotels are actually full.",
      "A listing does not show occupancy, rates, or who the guests are.",
      false,
    ),
  );

  return {
    positives,
    concerns,
    insufficient,
    validate,
    recommendations: [
      {
        id: "rec-visitors",
        text: "Residential population does not establish hotel demand. Visitor statistics for the city or province are not in this assessment.",
        target: "opportunity",
      },
      {
        id: "rec-positioning",
        text: "Room rates and positioning are not in the listings. Hostels, motels, and resorts may serve a different guest, so a count of lodging is not a count of direct competitors.",
        target: "area",
      },
      {
        id: "rec-access",
        text: "Route calculations do not establish the roads, transit, or parking a guest would actually use.",
        target: "area",
      },
      {
        id: "rec-flood",
        text: "Flood exposure at this address and nearby development plans have not been established beyond the wider-area screening.",
        target: "risks",
      },
    ],
    demandSupported: demandFindings.length > 0,
  };
}

function decideStatus(input: {
  kind: "hotel" | "local";
  demandSupported: boolean;
  hasLocalContext: boolean;
  label: string;
  concerns: SuitabilityItem[];
}): { status: SuitabilityStatus; statusReasons: string[] } {
  if (input.kind === "hotel" && !input.demandSupported) {
    return {
      status: "insufficient_evidence",
      statusReasons: [
        "Demand evidence is missing for a hotel here. Access and nearby places do not show that people want to stay.",
      ],
    };
  }
  if (!input.demandSupported) {
    if (input.hasLocalContext) {
      return {
        status: "mixed_indicators",
        statusReasons: [
          `Based on the available evidence, this location has some characteristics that could support ${withArticle(input.label.toLowerCase())}, but customer demand has not yet been established.`,
        ],
      };
    }
    return {
      status: "insufficient_evidence",
      statusReasons: [
        `There is not enough evidence yet to describe the opportunity for ${withArticle(input.label.toLowerCase())} here.`,
      ],
    };
  }
  if (input.concerns.some((concern) => concern.supportsStatus)) {
    return {
      status: "mixed_indicators",
      statusReasons: [
        "Cited evidence of demand is present, and so are concerns that still need checking. This is not a prediction that the business will succeed.",
      ],
    };
  }
  return {
    status: "promising_indicators",
    statusReasons: [
      "Cited evidence of demand is present. That still does not predict that this site will succeed.",
    ],
  };
}

export function evaluateSuitability(input: Evidence): SuitabilityResult {
  const template = getAnalysisTemplate(input.assessment.templateId);
  const kind = template.id === "hotel" ? "hotel" : "local";
  const drafted = kind === "hotel" ? hotelEvidence(input, template) : localEvidence(input, template);
  const concerns = drafted.concerns;
  const hasLocalContext =
    drafted.positives.length > 0 ||
    (input.assessment.direct.retrieved && input.assessment.direct.returned > 0) ||
    input.assessment.travel.length > 0;
  const decision = decideStatus({
    kind,
    demandSupported: drafted.demandSupported,
    hasLocalContext,
    label: template.label,
    concerns,
  });
  const outdatedAssessment =
    !input.assessment.templateRevision ||
    input.assessment.templateRevision !== ASSESSMENT_TEMPLATE_REVISION ||
    input.assessment.methodologyVersion !== METHODOLOGY_VERSION;

  const insufficient = [...drafted.insufficient];
  if (outdatedAssessment) {
    insufficient.unshift(
      item(
        "assessment-older",
        "insufficient",
        "This assessment was saved under an older method or template.",
        "Run it again before treating competitor categories or nearby places as current.",
        false,
        ["methodology"],
      ),
    );
  }
  if (input.demographics && demographicsLookupFailed(input.demographics)) {
    insufficient.push(
      item(
        "demographics-failed",
        "insufficient",
        "The demographics lookup did not finish.",
        "That is a failed lookup, not a finding that the area has no population statistics.",
        false,
      ),
    );
  }

  return {
    ruleVersion: SUITABILITY_RULE_VERSION,
    businessId: template.id,
    rulesAvailable: true,
    status: decision.status,
    statusLabel: STATUS_LABEL[decision.status],
    statusReasons: decision.statusReasons,
    positives: drafted.positives,
    concerns,
    insufficient,
    validate: drafted.validate,
    recommendations: drafted.recommendations,
    outdatedAssessment,
    research: {
      demographics: researchState(input.demographics, input.demographics ? demographicsLookupFailed(input.demographics) : false),
      market: researchState(input.market, input.market ? marketLookupFailed(input.market) : false),
      siteContext: siteContextState(input.siteContext),
    },
  };
}
