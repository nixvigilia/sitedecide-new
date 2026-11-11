-- CreateTable
CREATE TABLE "ph_geography_releases" (
    "id" TEXT NOT NULL,
    "as_of" DATE NOT NULL,
    "source_url" TEXT NOT NULL,
    "publisher" TEXT NOT NULL,

    CONSTRAINT "ph_geography_releases_pkey" PRIMARY KEY ("id")
);

INSERT INTO "ph_geography_releases" ("id", "as_of", "source_url", "publisher")
VALUES (
    'psa-psgc-2026-09-30',
    DATE '2026-09-30',
    'https://psa.gov.ph/classification/psgc',
    'Philippine Statistics Authority'
);

-- AlterTable
ALTER TABLE "ph_regions" ADD COLUMN "release_id" TEXT;
ALTER TABLE "ph_provinces" ADD COLUMN "release_id" TEXT;
ALTER TABLE "ph_city_municipalities" ADD COLUMN "release_id" TEXT;
ALTER TABLE "ph_submunicipalities" ADD COLUMN "release_id" TEXT;
ALTER TABLE "ph_barangays" ADD COLUMN "release_id" TEXT;

UPDATE "ph_regions" SET "release_id" = 'psa-psgc-2026-09-30';
UPDATE "ph_provinces" SET "release_id" = 'psa-psgc-2026-09-30';
UPDATE "ph_city_municipalities" SET "release_id" = 'psa-psgc-2026-09-30';
UPDATE "ph_submunicipalities" SET "release_id" = 'psa-psgc-2026-09-30';
UPDATE "ph_barangays" SET "release_id" = 'psa-psgc-2026-09-30';

ALTER TABLE "ph_regions" ALTER COLUMN "release_id" SET NOT NULL;
ALTER TABLE "ph_provinces" ALTER COLUMN "release_id" SET NOT NULL;
ALTER TABLE "ph_city_municipalities" ALTER COLUMN "release_id" SET NOT NULL;
ALTER TABLE "ph_submunicipalities" ALTER COLUMN "release_id" SET NOT NULL;
ALTER TABLE "ph_barangays" ALTER COLUMN "release_id" SET NOT NULL;

-- CreateIndex
CREATE INDEX "ph_regions_release_id_idx" ON "ph_regions"("release_id");
CREATE INDEX "ph_provinces_release_id_idx" ON "ph_provinces"("release_id");
CREATE INDEX "ph_city_municipalities_release_id_idx" ON "ph_city_municipalities"("release_id");
CREATE INDEX "ph_submunicipalities_release_id_idx" ON "ph_submunicipalities"("release_id");
CREATE INDEX "ph_barangays_release_id_idx" ON "ph_barangays"("release_id");

-- AddForeignKey
ALTER TABLE "ph_regions" ADD CONSTRAINT "ph_regions_release_id_fkey" FOREIGN KEY ("release_id") REFERENCES "ph_geography_releases"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ph_provinces" ADD CONSTRAINT "ph_provinces_release_id_fkey" FOREIGN KEY ("release_id") REFERENCES "ph_geography_releases"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ph_city_municipalities" ADD CONSTRAINT "ph_city_municipalities_release_id_fkey" FOREIGN KEY ("release_id") REFERENCES "ph_geography_releases"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ph_submunicipalities" ADD CONSTRAINT "ph_submunicipalities_release_id_fkey" FOREIGN KEY ("release_id") REFERENCES "ph_geography_releases"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ph_barangays" ADD CONSTRAINT "ph_barangays_release_id_fkey" FOREIGN KEY ("release_id") REFERENCES "ph_geography_releases"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
