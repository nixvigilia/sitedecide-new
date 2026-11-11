-- Barangay centroid coverage in ph_barangays (run in psql / Supabase SQL editor).
-- After seed: pnpm seed:ph:coordinates

-- 1) Summary counts
SELECT
  COUNT(*)::int AS total_barangays,
  COUNT(*) FILTER (
    WHERE latitude IS NOT NULL AND longitude IS NOT NULL
  )::int AS with_coordinates,
  COUNT(*) FILTER (
    WHERE latitude IS NULL OR longitude IS NULL
  )::int AS missing_coordinates,
  COUNT(*) FILTER (
    WHERE latitude IS NULL AND longitude IS NOT NULL
  )::int AS missing_latitude_only,
  COUNT(*) FILTER (
    WHERE longitude IS NULL AND latitude IS NOT NULL
  )::int AS missing_longitude_only,
  COUNT(*) FILTER (
    WHERE coordinate_source IS NULL
      AND latitude IS NOT NULL
      AND longitude IS NOT NULL
  )::int AS has_coords_but_no_source
FROM ph_barangays;

-- 2) Rows missing coordinates (full list; remove LIMIT if you want everything)
SELECT
  b.psgc,
  b.name AS barangay_name,
  cm.name AS city_municipality,
  p.name AS province,
  b.latitude,
  b.longitude,
  b.coordinate_source
FROM ph_barangays b
JOIN ph_city_municipalities cm ON cm.psgc = b.city_municipality_psgc
LEFT JOIN ph_provinces p ON p.psgc = b.province_psgc
WHERE b.latitude IS NULL OR b.longitude IS NULL
ORDER BY b.psgc
LIMIT 500;

-- 3) Suspicious coordinates (outside PH bounding box; should be ~4.5–21.5°N, 116–127°E)
SELECT
  b.psgc,
  b.name,
  b.latitude,
  b.longitude,
  b.coordinate_source
FROM ph_barangays b
WHERE b.latitude IS NOT NULL
  AND b.longitude IS NOT NULL
  AND (
    b.latitude < 4.0
    OR b.latitude > 22.0
    OR b.longitude < 115.0
    OR b.longitude > 128.0
  )
ORDER BY b.psgc;
