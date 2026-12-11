# Industrial history in PIONEER

The place-profile context column previews one clearly labelled historical council area and includes an **Explore industrial history** button. The dialog retains one large chart, alongside a prominent scrollable list of every overlapping council. Selecting a council button or a keyboard-accessible map shape updates the chart. Areas with more than twelve councils include a name filter. The dialog includes a locator map with the TTWA outline, manufacturing/mining employment, manufacturing business history, accessible tables, CSV downloads and source notes. The original PIONEER opportunities and calculations are unchanged. On narrow screens the opportunity content appears before the supporting context column.

## Data and geography

The source is the commissioned `Deindustrialisation_map.zip`, supplied in December 2026. The build reads its `industrial_map_data.js` directly without executing it. The original archive is not modified or copied into the public website.

- Historical council geography contains 321 comparison areas based on 2016 LADs, including three grouped areas. All are preserved as supplied.
- Source council polygons are projected from WGS84 into British National Grid and intersected with PIONEER's original 2011 TTWA polygons. Intersections no larger than 0.01 km² or 0.1% of the smaller polygon, whichever is larger, are excluded as boundary slivers. This is a geographical relationship, not an allocation of jobs.
- Matching retains 584 relationships across all 149 TTWAs. All retained overlapping areas are visible in the council selector. The initial selection uses the stored default authority and is labelled as that council, not as a TTWA total.
- Maps show whole historical council areas and the TTWA outline. Display polygons are simplified by 70 metres only after the matching calculation. Grouped historical areas are labelled explicitly.
- Historical workforce estimates (1981–2018) and BRES employees (2015–2024) remain distinct. Both observations are preserved in the overlap years. The two series have different colours and line styles.
- VAT enterprise stocks (1994–2008) and modern business local units (2010–2026) remain distinct. There is no 2009 observation. No closures estimate, cross-source percentage-change headline or comparison with potential FTE is calculated.
- Original numeric precision and nulls are retained in JSON/CSV. Charts and tables display rounded whole counts. Missing observations break chart lines and are not zero-filled.

Each TTWA fetches only its own JSON file. Total profile assets are approximately 5 MB across all 149 places, with the largest under 170 KB. The 33 MB source map and its dependencies are not loaded by PIONEER. Full national/small-area historical choropleths and England comparison series are outside this profile integration.

## Rebuilding

Requires Python with `shapely` and `pyproj`, for the one-off data preparation only:

```text
python reference/scripts/build-industrial-history.py /path/to/Deindustrialisation_map.zip
```

Generated assets live under `reference/public/context/industrial-history/`. `provenance.json` includes source hashes, source links, mapping rules, retained matches and excluded slivers. These assets are copied into the static release by the existing staging script. Normal frontend builds do not require Python or access to the source archive.

Tests in `reference/tests/industrial-history.test.ts` check all profile relationships and data structure, shared-authority consistency, key source observations, grouped areas, source overlap, missing observations and CSV source/geography labels. An independent comparison of every exported observation with the original archive verified 65,408 values without alteration during implementation.

The feature is implemented in `reference/src/IndustrialHistory.tsx`, with pure chart/export helpers in `industrial-history.ts` and scoped presentation rules in `industrial-history.css`.
