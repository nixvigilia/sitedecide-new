/**
 * Philippine LGU income class (1st, 2nd, …) — not household income.
 *
 * PSA PSGC carries the class on provinces and cities/municipalities.
 * Legal basis and peso brackets: RA 11964 and BLGF/DOF implementing issuances.
 */

export const PH_LGU_INCOME_CLASSIFICATION = {
  /** Implementing Rules and Regulations of RA 11964 (BLGF). */
  irrUrl: "https://blgf.gov.ph/wp-content/uploads/2024/12/02.-IRR-of-RA-11964.pdf",
  /** Republic Act No. 11964 (Automatic Income Classification of LGUs Act). */
  republicActUrl:
    "https://elibrary.judiciary.gov.ph/thebookshelf/showdocs/2/96834",
  /** DOF department order on schedules under RA 11964 (first general reclassification). */
  dofScheduleUrl:
    "https://blgf.gov.ph/wp-content/uploads/2024/12/04.-BLGF-MC-No.-020.2024.pdf",
  /** BLGF landing for per-LGU certified schedules. */
  blgfDataUrl: "https://rpis.blgf.gov.ph/data/income-classification",
  blgfLandingUrl: "https://blgf.gov.ph/lgu-income-class/",
  certifyingAgency: "Department of Finance — Bureau of Local Government Finance",
  psgcPublisher: "Philippine Statistics Authority",
} as const;

export type PhLguLevel = "province" | "city" | "municipality";

export type PhIncomeClassBracket = {
  classLabel: string;
  minimumPesos: number | null;
  maximumPesos: number | null;
};

/** Average annual regular income bands under RA 11964 §4 (five classes per level). */
export const PH_INCOME_CLASS_BRACKETS: Record<PhLguLevel, PhIncomeClassBracket[]> = {
  province: [
    { classLabel: "1st", minimumPesos: 1_500_000_000, maximumPesos: null },
    { classLabel: "2nd", minimumPesos: 900_000_000, maximumPesos: 1_500_000_000 },
    { classLabel: "3rd", minimumPesos: 700_000_000, maximumPesos: 900_000_000 },
    { classLabel: "4th", minimumPesos: 500_000_000, maximumPesos: 700_000_000 },
    { classLabel: "5th", minimumPesos: null, maximumPesos: 500_000_000 },
  ],
  city: [
    { classLabel: "1st", minimumPesos: 1_300_000_000, maximumPesos: null },
    { classLabel: "2nd", minimumPesos: 1_000_000_000, maximumPesos: 1_300_000_000 },
    { classLabel: "3rd", minimumPesos: 800_000_000, maximumPesos: 1_000_000_000 },
    { classLabel: "4th", minimumPesos: 500_000_000, maximumPesos: 800_000_000 },
    { classLabel: "5th", minimumPesos: null, maximumPesos: 500_000_000 },
  ],
  municipality: [
    { classLabel: "1st", minimumPesos: 200_000_000, maximumPesos: null },
    { classLabel: "2nd", minimumPesos: 160_000_000, maximumPesos: 200_000_000 },
    { classLabel: "3rd", minimumPesos: 130_000_000, maximumPesos: 160_000_000 },
    { classLabel: "4th", minimumPesos: 90_000_000, maximumPesos: 130_000_000 },
    { classLabel: "5th", minimumPesos: null, maximumPesos: 90_000_000 },
  ],
};

/** PSA PSGC stores values such as `1st`, `2nd`, … on provinces and cities/municipalities only. */
export function formatPhIncomeClassLabel(value: string): string {
  const trimmed = value.trim();
  if (!trimmed) return "";
  if (/^\d+(st|nd|rd|th)$/i.test(trimmed)) {
    return `${trimmed.toLowerCase()} class`;
  }
  return trimmed;
}

export function describePhIncomeClassBracket(level: PhLguLevel, classLabel: string): string | null {
  const normalized = classLabel.trim().toLowerCase();
  const bracket = PH_INCOME_CLASS_BRACKETS[level].find((row) => row.classLabel === normalized);
  if (!bracket) return null;

  const floor =
    bracket.minimumPesos == null
      ? null
      : `₱${bracket.minimumPesos.toLocaleString("en-PH")} or more`;
  const ceiling =
    bracket.maximumPesos == null ? null : `less than ₱${bracket.maximumPesos.toLocaleString("en-PH")}`;

  if (floor && ceiling) return `${floor}, ${ceiling}`;
  if (floor) return floor;
  if (ceiling) return ceiling;
  return null;
}

/** Short prompt block for agents: distinguish LGU fiscal class from household income. */
export function phLguIncomeClassificationAdviserNotes(): string {
  return `Philippine LGU income class (when PSGC or BLGF is cited):
- "1st class", "2nd class", and so on classify the province, city, or municipality by its average annual regular income (LGU revenues), not by residents' household income or spending power.
- Basis: Republic Act No. 11964 and its IRR (${PH_LGU_INCOME_CLASSIFICATION.irrUrl}). Brackets differ for provinces, cities, and municipalities. DOF/BLGF certifies schedules (see BLGF MC No. 020-2024 and rpis.blgf.gov.ph).
- PSA PSGC (\`income_classification\` on provinces and cities/municipalities in the bundled release) reflects that official class for geography; barangays have no income class.
- Do not equate a higher class with wealthier residents or stronger retail demand. For household income, poverty, or wages, use published census or labor statistics, not LGU class.`;
}
