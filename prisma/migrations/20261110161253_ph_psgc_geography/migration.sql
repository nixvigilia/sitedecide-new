-- CreateEnum
CREATE TYPE "ph_city_class" AS ENUM ('cc', 'icc', 'huc');

-- CreateEnum
CREATE TYPE "ph_city_municipality_kind" AS ENUM ('city', 'municipality');

-- CreateEnum
CREATE TYPE "ph_urban_rural" AS ENUM ('urban', 'rural');

-- CreateTable
CREATE TABLE "ph_regions" (
    "psgc" CHAR(10) NOT NULL,
    "name" TEXT NOT NULL,
    "region_name" TEXT NOT NULL,
    "legacy_code" CHAR(9),
    "population_2020" INTEGER NOT NULL,
    "population_2024" INTEGER NOT NULL,

    CONSTRAINT "ph_regions_pkey" PRIMARY KEY ("psgc")
);

-- CreateTable
CREATE TABLE "ph_provinces" (
    "psgc" CHAR(10) NOT NULL,
    "region_psgc" CHAR(10) NOT NULL,
    "name" TEXT NOT NULL,
    "old_name" TEXT,
    "legacy_code" CHAR(9),
    "income_classification" TEXT NOT NULL,
    "population_2020" INTEGER NOT NULL,
    "population_2024" INTEGER NOT NULL,

    CONSTRAINT "ph_provinces_pkey" PRIMARY KEY ("psgc")
);

-- CreateTable
CREATE TABLE "ph_city_municipalities" (
    "psgc" CHAR(10) NOT NULL,
    "region_psgc" CHAR(10) NOT NULL,
    "province_psgc" CHAR(10),
    "name" TEXT NOT NULL,
    "old_name" TEXT,
    "legacy_code" CHAR(9),
    "kind" "ph_city_municipality_kind" NOT NULL,
    "city_class" "ph_city_class",
    "income_classification" TEXT,
    "is_capital" BOOLEAN NOT NULL DEFAULT false,
    "population_2020" INTEGER NOT NULL,
    "population_2024" INTEGER NOT NULL,

    CONSTRAINT "ph_city_municipalities_pkey" PRIMARY KEY ("psgc")
);

-- CreateTable
CREATE TABLE "ph_submunicipalities" (
    "psgc" CHAR(10) NOT NULL,
    "region_psgc" CHAR(10) NOT NULL,
    "city_municipality_psgc" CHAR(10) NOT NULL,
    "name" TEXT NOT NULL,
    "legacy_code" CHAR(9),
    "population_2020" INTEGER NOT NULL,
    "population_2024" INTEGER NOT NULL,

    CONSTRAINT "ph_submunicipalities_pkey" PRIMARY KEY ("psgc")
);

-- CreateTable
CREATE TABLE "ph_barangays" (
    "psgc" CHAR(10) NOT NULL,
    "region_psgc" CHAR(10) NOT NULL,
    "province_psgc" CHAR(10),
    "city_municipality_psgc" CHAR(10) NOT NULL,
    "submunicipality_psgc" CHAR(10),
    "name" TEXT NOT NULL,
    "legacy_code" CHAR(9),
    "urban_rural" "ph_urban_rural" NOT NULL,
    "is_poblacion" BOOLEAN NOT NULL,
    "population_2020" INTEGER,
    "population_2024" INTEGER NOT NULL,

    CONSTRAINT "ph_barangays_pkey" PRIMARY KEY ("psgc")
);

-- CreateIndex
CREATE INDEX "ph_provinces_region_psgc_idx" ON "ph_provinces"("region_psgc");

-- CreateIndex
CREATE INDEX "ph_provinces_name_idx" ON "ph_provinces"("name");

-- CreateIndex
CREATE INDEX "ph_city_municipalities_region_psgc_idx" ON "ph_city_municipalities"("region_psgc");

-- CreateIndex
CREATE INDEX "ph_city_municipalities_province_psgc_idx" ON "ph_city_municipalities"("province_psgc");

-- CreateIndex
CREATE INDEX "ph_city_municipalities_kind_idx" ON "ph_city_municipalities"("kind");

-- CreateIndex
CREATE INDEX "ph_city_municipalities_name_idx" ON "ph_city_municipalities"("name");

-- CreateIndex
CREATE INDEX "ph_submunicipalities_region_psgc_idx" ON "ph_submunicipalities"("region_psgc");

-- CreateIndex
CREATE INDEX "ph_submunicipalities_city_municipality_psgc_idx" ON "ph_submunicipalities"("city_municipality_psgc");

-- CreateIndex
CREATE INDEX "ph_barangays_region_psgc_idx" ON "ph_barangays"("region_psgc");

-- CreateIndex
CREATE INDEX "ph_barangays_province_psgc_idx" ON "ph_barangays"("province_psgc");

-- CreateIndex
CREATE INDEX "ph_barangays_city_municipality_psgc_idx" ON "ph_barangays"("city_municipality_psgc");

-- CreateIndex
CREATE INDEX "ph_barangays_submunicipality_psgc_idx" ON "ph_barangays"("submunicipality_psgc");

-- CreateIndex
CREATE INDEX "ph_barangays_name_idx" ON "ph_barangays"("name");

-- AddForeignKey
ALTER TABLE "ph_provinces" ADD CONSTRAINT "ph_provinces_region_psgc_fkey" FOREIGN KEY ("region_psgc") REFERENCES "ph_regions"("psgc") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ph_city_municipalities" ADD CONSTRAINT "ph_city_municipalities_region_psgc_fkey" FOREIGN KEY ("region_psgc") REFERENCES "ph_regions"("psgc") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ph_city_municipalities" ADD CONSTRAINT "ph_city_municipalities_province_psgc_fkey" FOREIGN KEY ("province_psgc") REFERENCES "ph_provinces"("psgc") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ph_submunicipalities" ADD CONSTRAINT "ph_submunicipalities_region_psgc_fkey" FOREIGN KEY ("region_psgc") REFERENCES "ph_regions"("psgc") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ph_submunicipalities" ADD CONSTRAINT "ph_submunicipalities_city_municipality_psgc_fkey" FOREIGN KEY ("city_municipality_psgc") REFERENCES "ph_city_municipalities"("psgc") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ph_barangays" ADD CONSTRAINT "ph_barangays_region_psgc_fkey" FOREIGN KEY ("region_psgc") REFERENCES "ph_regions"("psgc") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ph_barangays" ADD CONSTRAINT "ph_barangays_province_psgc_fkey" FOREIGN KEY ("province_psgc") REFERENCES "ph_provinces"("psgc") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ph_barangays" ADD CONSTRAINT "ph_barangays_city_municipality_psgc_fkey" FOREIGN KEY ("city_municipality_psgc") REFERENCES "ph_city_municipalities"("psgc") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ph_barangays" ADD CONSTRAINT "ph_barangays_submunicipality_psgc_fkey" FOREIGN KEY ("submunicipality_psgc") REFERENCES "ph_submunicipalities"("psgc") ON DELETE RESTRICT ON UPDATE CASCADE;
