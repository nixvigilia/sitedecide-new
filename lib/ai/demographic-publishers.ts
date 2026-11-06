/**
 * National statistics offices and census agencies, plus compilers that regularly
 * republish the same figures. Countries absent from this list still use the
 * general official-statistics search. The list only changes search order.
 */
const COUNTRY_PUBLISHERS: Record<string, { national: string[]; secondary?: string[] }> = {
  PH: { national: ["psa.gov.ph"], secondary: ["philatlas.com"] },
  US: { national: ["census.gov"] },
  GB: { national: ["ons.gov.uk"] },
  AU: { national: ["abs.gov.au"] },
  CA: { national: ["statcan.gc.ca"] },
  SG: { national: ["singstat.gov.sg"] },
  JP: { national: ["stat.go.jp"] },
  KR: { national: ["kostat.go.kr"] },
  NZ: { national: ["stats.govt.nz"] },
  DE: { national: ["destatis.de"] },
  FR: { national: ["insee.fr"] },
  IE: { national: ["cso.ie"] },
  NL: { national: ["cbs.nl"] },
  SE: { national: ["scb.se"] },
  NO: { national: ["ssb.no"] },
  DK: { national: ["dst.dk"] },
  FI: { national: ["stat.fi"] },
  ES: { national: ["ine.es"] },
  IT: { national: ["istat.it"] },
  PT: { national: ["ine.pt"] },
  BR: { national: ["ibge.gov.br"] },
  MX: { national: ["inegi.org.mx"] },
  ZA: { national: ["statssa.gov.za"] },
  IN: { national: ["mospi.gov.in", "censusindia.gov.in"] },
  ID: { national: ["bps.go.id"] },
  MY: { national: ["dosm.gov.my"] },
  TH: { national: ["nso.go.th"] },
  VN: { national: ["gso.gov.vn"] },
  HK: { national: ["censtatd.gov.hk"] },
  TW: { national: ["stat.gov.tw"] },
  CL: { national: ["ine.cl"] },
  CO: { national: ["dane.gov.co"] },
  AR: { national: ["indec.gob.ar"] },
  PL: { national: ["stat.gov.pl"] },
  AT: { national: ["statistik.at"] },
  CH: { national: ["bfs.admin.ch"] },
  BE: { national: ["statbel.fgov.be"] },
  TR: { national: ["tuik.gov.tr"] },
  IL: { national: ["cbs.gov.il"] },
};

const GLOBAL_SECONDARY_HOSTS = ["citypopulation.de"];

const INTERNATIONAL_HOSTS = [
  "data.un.org",
  "population.un.org",
  "unstats.un.org",
  "data.worldbank.org",
  "databank.worldbank.org",
  "worldbank.org",
  "stats.oecd.org",
  "data.oecd.org",
  "oecd.org",
];

/** Phrases that mark a statistical publication, not a government page that merely mentions people. */
export const STATISTICAL_PUBLICATION =
  /\b(census of population|population census|census of population and housing|official statistics|statistical yearbook|household population|american community survey|demographic statistics|labour force survey|labor force survey|population and housing census)\b/i;

function hostnameOf(urlOrHost: string) {
  try {
    return new URL(urlOrHost).hostname.replace(/^www\./, "").toLowerCase();
  } catch {
    return urlOrHost.replace(/^www\./, "").toLowerCase();
  }
}

function hostMatches(hostname: string, candidate: string) {
  return hostname === candidate || hostname.endsWith(`.${candidate}`);
}

function countryPublishers(countryCode: string | null | undefined) {
  if (!countryCode) return undefined;
  return COUNTRY_PUBLISHERS[countryCode.toUpperCase()];
}

export function nationalStatisticsHosts(countryCode: string | null | undefined) {
  return countryPublishers(countryCode)?.national ?? [];
}

export function secondaryPublisherHosts(countryCode: string | null | undefined) {
  return [...new Set([...(countryPublishers(countryCode)?.secondary ?? []), ...GLOBAL_SECONDARY_HOSTS])];
}

export function isNationalStatisticsHost(hostname: string, countryCode?: string | null) {
  const host = hostnameOf(hostname);
  const preferred = nationalStatisticsHosts(countryCode);
  if (preferred.some((item) => hostMatches(host, item))) return true;
  if (countryCode) return false;
  return Object.values(COUNTRY_PUBLISHERS).some((entry) => entry.national.some((item) => hostMatches(host, item)));
}

export function isInternationalStatisticsHost(hostname: string) {
  const host = hostnameOf(hostname);
  return INTERNATIONAL_HOSTS.some((item) => hostMatches(host, item));
}

export function isSecondaryPublisherHost(hostname: string, countryCode?: string | null) {
  const host = hostnameOf(hostname);
  return secondaryPublisherHosts(countryCode).some((item) => hostMatches(host, item));
}
