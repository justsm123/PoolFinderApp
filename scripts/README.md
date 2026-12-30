# US swimming directory

The snapshot includes named entries from [Geofabrik's US shapefiles](https://download.geofabrik.de/north-america/us/), both points and areas in POI class 2253. This class includes pools, water parks and swimming facilities. Each row is a mapped feature. A venue can have multiple pools. Mapping is incomplete, and listings can be outdated or restricted. Do not use these counts as a census.

The generated [directory](../public/usPools.json) is © OpenStreetMap contributors, distributed under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Fields in order are feature key (n for point, a for area), name, latitude, longitude, region, approximate postal place and approximate ZIP. Polygon positions are bounding box centers. Postal labels use the closest same-state [GeoNames](https://download.geonames.org/export/zip/) US postal center within 30 miles, under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). A blank postal area means no local match. ZIP searches use rounded GeoNames points and a 25-mile radius. Puerto Rico and the Virgin Islands have region searches but are outside this ZIP file.

Generic and residential names and likely non-pool facilities are filtered heuristically. Nearby duplicate names and points near existing NYC Parks and Atlanta Aquatics records are suppressed. Pool categories and features for OSM records are inferred from names. Verify actual access before visiting.

## Refresh

From the repository root, use Python 3 and curl. Start with an empty /tmp/pf-osm directory for a fresh snapshot. Successful regions are cached to support resuming interrupted downloads.

```sh
curl -fsSL https://download.geofabrik.de/index-v1.json -o /tmp/pf-index.json
curl -fsSL https://download.geonames.org/export/zip/US.zip -o /tmp/pf-us.zip
python3 scripts/import_osm.py
python3 scripts/build_directory.py
npm run test
```

The importer uses HTTP ranges and verifies ZIP checksums for each layer. Review the resulting data changes before publishing.

## Pool visit details

Run `python3 scripts/pool_facts.py /tmp/pool-facts-2026-12-29` with a new cache directory for each refresh. Reuse that directory to resume after an interruption with the same usPools.json. Wait before resuming if Overpass rate limits requests. Review the changes and update the displayed snapshot date in VisitGuide.jsx before release.

- [Facility facts](../public/osmFacts.json) © OpenStreetMap contributors, available under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). The script uses Overpass to match ID, location and name, select facility tags and convert them to display fields. Access and opening times are community reports, not live operating status.
- [NYC Parks pool types](../src/data/nycTypes.json) use the [NYC Open Data pool inventory](https://data.cityofnewyork.us/resource/y5rm-wagw.json). Check the [NYC Parks pool guide](https://nycgovparks.org/highlights/places-to-go/pools) and [Atlanta Aquatics](https://www.atlantaga.gov/government/departments/department-parks-recreation/office-of-recreation/aquatics) when refreshing the manually summarized policies, hours and phone numbers in src/data/visitFacts.js.
- The browser adds details only to imported directory rows. Listings edited by administrators or submitted by members use their own fields. The refresh never writes to MySQL.
