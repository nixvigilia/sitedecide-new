import { PH_FIES_RELEASE, PH_OWS_RELEASE } from "@/lib/ph-labor/release";

/** Short prompt block: family income, wages, and LGU class are different measurements. */
export function phLaborStatisticsAdviserNotes(): string {
  return `Philippine family income and wages (when a PSA finding is cited):
- Family Income and Expenditure Survey figures (${PH_FIES_RELEASE.sourceUrl}) are average annual family income and expenditure for a province, highly urbanized city, or region. 2025 figures marked preliminary are provisional. They are not barangay income and not customer demand.
- Occupational Wages Survey figures (August 2024, ${PH_OWS_RELEASE.sourceUrl}) are average monthly pay of time-rated full-time workers in a region or a national industry. Use them as labor cost, not as household spending power.
- Do not treat either figure as the LGU income class, and do not treat a higher wage or family income as proof that this pin has stronger retail demand.`;
}
