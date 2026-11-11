-- CreateEnum
CREATE TYPE "ph_family_income_level" AS ENUM ('region', 'province', 'city');

-- CreateTable
CREATE TABLE "ph_family_income_releases" (
    "id" TEXT NOT NULL,
    "publisher" TEXT NOT NULL,
    "source_url" TEXT NOT NULL,
    "title" TEXT NOT NULL,
    "preliminary_year" INTEGER,

    CONSTRAINT "ph_family_income_releases_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ph_family_incomes" (
    "release_id" TEXT NOT NULL,
    "psgc" CHAR(10) NOT NULL,
    "level" "ph_family_income_level" NOT NULL,
    "name" TEXT NOT NULL,
    "year" INTEGER NOT NULL,
    "preliminary" BOOLEAN NOT NULL DEFAULT false,
    "families" INTEGER NOT NULL,
    "average_income_php" INTEGER NOT NULL,
    "average_expenditure_php" INTEGER NOT NULL,

    CONSTRAINT "ph_family_incomes_pkey" PRIMARY KEY ("release_id","psgc","year")
);

-- CreateTable
CREATE TABLE "ph_labor_statistics_releases" (
    "id" TEXT NOT NULL,
    "as_of" DATE NOT NULL,
    "publisher" TEXT NOT NULL,
    "source_url" TEXT NOT NULL,
    "title" TEXT NOT NULL,

    CONSTRAINT "ph_labor_statistics_releases_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ph_regional_wages" (
    "release_id" TEXT NOT NULL,
    "region_psgc" CHAR(10) NOT NULL,
    "basic_pay" INTEGER NOT NULL,
    "allowance" INTEGER NOT NULL,
    "wage_rate" INTEGER NOT NULL,

    CONSTRAINT "ph_regional_wages_pkey" PRIMARY KEY ("release_id","region_psgc")
);

-- CreateTable
CREATE TABLE "ph_industry_wages" (
    "release_id" TEXT NOT NULL,
    "industry_key" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "basic_pay" INTEGER NOT NULL,
    "allowance" INTEGER NOT NULL,
    "wage_rate" INTEGER NOT NULL,

    CONSTRAINT "ph_industry_wages_pkey" PRIMARY KEY ("release_id","industry_key")
);

-- CreateIndex
CREATE INDEX "ph_family_incomes_psgc_year_idx" ON "ph_family_incomes"("psgc", "year");

-- AddForeignKey
ALTER TABLE "ph_family_incomes" ADD CONSTRAINT "ph_family_incomes_release_id_fkey" FOREIGN KEY ("release_id") REFERENCES "ph_family_income_releases"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ph_regional_wages" ADD CONSTRAINT "ph_regional_wages_release_id_fkey" FOREIGN KEY ("release_id") REFERENCES "ph_labor_statistics_releases"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ph_regional_wages" ADD CONSTRAINT "ph_regional_wages_region_psgc_fkey" FOREIGN KEY ("region_psgc") REFERENCES "ph_regions"("psgc") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ph_industry_wages" ADD CONSTRAINT "ph_industry_wages_release_id_fkey" FOREIGN KEY ("release_id") REFERENCES "ph_labor_statistics_releases"("id") ON DELETE CASCADE ON UPDATE CASCADE;
