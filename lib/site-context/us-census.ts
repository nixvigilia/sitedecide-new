import type { Coordinates } from "@/lib/map/schema";
import type { DemographicCategory, ResearchFinding, ResearchGeographyLevel, ResearchSource } from "@/lib/ai/schemas/research-finding";

/** Latest ACS 5-year release used for income, age, households, and employment. */
export const ACS_YEAR = 2024;
/** Earlier ACS 5-year release on the same 2020 tract geography, used only for change. */
const ACS_EARLIER_YEAR = 2020;

const GEOCODER = "https://geocoding.geo.census.gov/geocoder/geographies/coordinates";
const ACS_MISSING = new Set([-666666666, -999999999, -888888888, -555555555, -333333333, -222222222]);

type GeoCodes = {
  state: string;
  county: string;
  tract: string | null;
  place: string | null;
  tractName: string | null;
  placeName: string | null;
  countyName: string | null;
  landAreaSqM: number | null;
};

type Measure = {
  variable: string;
  category: DemographicCategory;
  unit: string;
  label: string;
};

const TRACT_MEASURES: Measure[] = [
  { variable: "B01003_001E", category: "population", unit: "residents", label: "total population" },
  { variable: "B11001_001E", category: "households", unit: "households", label: "households" },
  { variable: "B25010_001E", category: "household_size", unit: "people per household", label: "average household size" },
  { variable: "B01002_001E", category: "age", unit: "years", label: "median age" },
  { variable: "B19013_001E", category: "household_income", unit: "USD per year", label: "median household income" },
];

export function hasUsCensusKey() {
  return Boolean(process.env.US_CENSUS_API_KEY?.trim());
}

/** Census Bureau geography for a coordinate. Null when the point is outside the United States. */
export function parseCensusGeographies(payload: unknown): GeoCodes | null {
  const geographies = (payload as { result?: { geographies?: Record<string, Array<Record<string, string>>> } })?.result
    ?.geographies;
  if (!geographies) return null;
  const tract = geographies["Census Tracts"]?.[0];
  const county = geographies.Counties?.[0];
  const place = geographies["Incorporated Places"]?.[0] ?? geographies["Census Designated Places"]?.[0];
  const state = tract?.STATE ?? county?.STATE ?? place?.STATE;
  const countyCode = tract?.COUNTY ?? county?.COUNTY;
  if (!state || !countyCode) return null;
  const land = Number(tract?.AREALAND ?? county?.AREALAND);
  return {
    state,
    county: countyCode,
    tract: tract?.TRACT ?? null,
    place: place?.PLACE ?? null,
    tractName: tract?.NAME ?? null,
    placeName: place?.NAME ?? null,
    countyName: county?.NAME ?? null,
    landAreaSqM: Number.isFinite(land) && land > 0 ? land : null,
  };
}

/** One ACS data row: header names, then values. Sentinel codes become null. */
export function parseAcsRow(table: unknown): Record<string, number | null> | null {
  if (!Array.isArray(table) || table.length < 2 || !Array.isArray(table[0]) || !Array.isArray(table[1])) return null;
  const headers = table[0].map(String);
  const values = table[1].map(String);
  const row: Record<string, number | null> = {};
  headers.forEach((header, index) => {
    const numeric = Number(values[index]);
    row[header] = Number.isFinite(numeric) && !ACS_MISSING.has(numeric) ? numeric : null;
  });
  return row;
}

export type CensusDemographics = {
  findings: ResearchFinding[];
  sources: ResearchSource[];
  gaps: string[];
};

export async function fetchUsCensusDemographics(
  point: Coordinates,
  retrievedAt = new Date().toISOString(),
): Promise<CensusDemographics | null> {
  const key = process.env.US_CENSUS_API_KEY?.trim();
  if (!key) return null;
  const geo = await geocode(point);
  if (!geo) return null;

  const findings: ResearchFinding[] = [];
  const sources: ResearchSource[] = [];
  const gaps: string[] = [];

  const tractGeo = geo.tract
    ? { for: `tract:${geo.tract}`, inn: [`state:${geo.state}`, `county:${geo.county}`], name: geo.tractName, level: "census_tract" as const }
    : { for: `county:${geo.county}`, inn: [`state:${geo.state}`], name: geo.countyName, level: "county" as const };

  const variables = [
    ...TRACT_MEASURES.map((item) => item.variable),
    "B17001_001E",
    "B17001_002E",
    "B23025_003E",
    "B23025_005E",
  ];
  const current = await acsRow(key, ACS_YEAR, variables, tractGeo.for, tractGeo.inn);
  const earlier = await acsRow(key, ACS_EARLIER_YEAR, ["B01003_001E"], tractGeo.for, tractGeo.inn);
  if (!current || !tractGeo.name) {
    return { findings, sources, gaps: ["U.S. Census figures could not be read for this location."] };
  }

  const source = makeSource(retrievedAt, tractGeo.level);
  sources.push(source);
  const areaNote =
    tractGeo.level === "census_tract"
      ? "American Community Survey 5-year estimate for this census tract. It is not a count of people who can walk or drive to the site, and it is not customer demand."
      : "American Community Survey 5-year estimate for the county. No census tract was returned for this point.";

  for (const measure of TRACT_MEASURES) {
    const value = current[measure.variable];
    if (value === null || value === undefined) {
      gaps.push(`${measure.label}: not published for ${tractGeo.name}.`);
      continue;
    }
    findings.push(finding(findings.length + 1, measure, value, tractGeo.name, tractGeo.level, areaNote, source.id));
  }

  const povertyUniverse = current.B17001_001E;
  const povertyCount = current.B17001_002E;
  if (povertyUniverse && povertyCount !== null && povertyCount !== undefined && povertyUniverse > 0) {
    const percent = Math.round((povertyCount / povertyUniverse) * 1000) / 10;
    findings.push(
      finding(
        findings.length + 1,
        { variable: "B17001", category: "poverty", unit: "percent", label: "share of people with income below the poverty level" },
        percent,
        tractGeo.name,
        tractGeo.level,
        `${areaNote} Computed from ACS table B17001.`,
        source.id,
      ),
    );
  }

  const laborForce = current.B23025_003E;
  const unemployed = current.B23025_005E;
  if (laborForce && unemployed !== null && unemployed !== undefined && laborForce > 0) {
    const percent = Math.round((unemployed / laborForce) * 1000) / 10;
    findings.push(
      finding(
        findings.length + 1,
        { variable: "B23025", category: "employment", unit: "percent", label: "unemployment rate in the civilian labor force" },
        percent,
        tractGeo.name,
        tractGeo.level,
        `${areaNote} Computed from ACS table B23025.`,
        source.id,
      ),
    );
  }

  const population = current.B01003_001E;
  const previous = earlier?.B01003_001E;
  if (population && previous && previous > 0) {
    const change = Math.round(((population - previous) / previous) * 1000) / 10;
    findings.push(
      finding(
        findings.length + 1,
        { variable: "B01003_001E", category: "population_growth", unit: "percent", label: `population change from ${ACS_EARLIER_YEAR} to ${ACS_YEAR}` },
        change,
        tractGeo.name,
        tractGeo.level,
        `${areaNote} Percent change between two ACS 5-year population estimates.`,
        source.id,
      ),
    );
  }

  if (population && geo.landAreaSqM && tractGeo.level === "census_tract") {
    const density = Math.round(population / (geo.landAreaSqM / 1_000_000));
    findings.push(
      finding(
        findings.length + 1,
        { variable: "B01003_001E", category: "population_density", unit: "residents per km²", label: "population density" },
        density,
        tractGeo.name,
        tractGeo.level,
        `${areaNote} Density uses the Census tract land area.`,
        source.id,
      ),
    );
  }

  gaps.push("Daytime population is not published in the American Community Survey.");
  return { findings, sources, gaps };
}

function finding(
  index: number,
  measure: Measure,
  value: number,
  geographyName: string,
  level: ResearchGeographyLevel,
  limitation: string,
  sourceId: string,
): ResearchFinding {
  const formatted = Number.isInteger(value) ? value.toLocaleString("en-US") : value.toLocaleString("en-US");
  return {
    id: `census-${index}`,
    category: measure.category,
    finding: `${geographyName} had a ${measure.label} of ${formatted} ${measure.unit} in the ${ACS_YEAR} ACS 5-year estimates.`,
    value,
    unit: measure.unit,
    geography: { name: geographyName, level },
    evidence: "estimated",
    confidence: "high",
    limitations: [limitation, "The estimate is published without its margin of error."],
    sourceIds: [sourceId],
  };
}

function makeSource(retrievedAt: string, level: ResearchGeographyLevel): ResearchSource {
  const url = `https://www.census.gov/programs-surveys/acs/data.html`;
  return {
    id: "src-census",
    publisher: "U.S. Census Bureau",
    url,
    title: `American Community Survey 5-year estimates, ${ACS_YEAR}`,
    publishedAt: null,
    referenceYear: ACS_YEAR,
    retrievedAt,
    excerpt: `American Community Survey 5-year estimates for the ${level === "census_tract" ? "census tract" : "county"} containing the site. Retrieved from api.census.gov.`,
  };
}

async function geocode(point: Coordinates): Promise<GeoCodes | null> {
  const url = new URL(GEOCODER);
  url.searchParams.set("x", String(point.longitude));
  url.searchParams.set("y", String(point.latitude));
  url.searchParams.set("benchmark", "Public_AR_Current");
  url.searchParams.set("vintage", "Current_Current");
  url.searchParams.set("format", "json");
  const response = await fetch(url, { signal: AbortSignal.timeout(12_000) });
  if (!response.ok) return null;
  return parseCensusGeographies(await response.json());
}

async function acsRow(key: string, year: number, variables: string[], forClause: string, inn: string[]) {
  const url = new URL(`https://api.census.gov/data/${year}/acs/acs5`);
  url.searchParams.set("get", ["NAME", ...variables].join(","));
  url.searchParams.set("for", forClause);
  for (const part of inn) {
    const [name, value] = part.split(":");
    url.searchParams.append("in", `${name}:${value}`);
  }
  url.searchParams.set("key", key);
  const response = await fetch(url, { signal: AbortSignal.timeout(12_000) });
  if (!response.ok) return null;
  const text = await response.text();
  if (!text.trim()) return null;
  return parseAcsRow(JSON.parse(text) as unknown);
}
