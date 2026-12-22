"""Build offline US swim listings from Geofabrik POIs and GeoNames postal centers."""
import json
import math
import re
import sys
import zipfile
from collections import Counter, defaultdict
from pathlib import Path

from import_osm import CACHE

DATA = Path(__file__).resolve().parents[1] / 'src' / 'data'
regions = {}
names = {}
for feature in json.loads(Path('/tmp/pf-index.json').read_text())['features']:
    props = feature['properties']
    if props['id'].startswith('us/'):
        code = props['iso3166-2'][0][3:]
        names[code] = props['name']
        regions[props['id'][3:]] = code
regions.update(norcal='CA', socal='CA')

postal = defaultdict(list)
with zipfile.ZipFile('/tmp/pf-us.zip') as archive:
    for line in archive.read('US.txt').decode().splitlines():
        fields = line.split('\t')
        code = fields[4]
        if code in names and fields[9] and fields[10]:
            postal[code].append((float(fields[9]), float(fields[10]), fields[2], fields[1]))

# Do not advertise residential pools, splash pads or standalone spas as swim facilities.
exclude = re.compile(
    r'\b(private|residential|residents?|condos?|condominiums?|apartments?|apts?|'
    r'pool service|pool supply|pumping station|hottub|infinity tub|dog beach|dog park|homeowners?|hoa|homes?|townhomes?|backyard|hot tubs?|jacuzzi|spa|'
    r'splash ?(pads?|parks?|playgrounds?)|spray ?(grounds?|parks?)|dog pool|'
    r'fountain|lazy river|water ?slides?|closed|abandoned)\b', re.I)
generic = {'pool', 'swimming pool', 'the pool', 'swimming', 'swim', 'swimming pools'}
official = [(lat, lng) for _, _, _, _, lat, lng in json.loads((DATA/'nyc.json').read_text())]
official.extend([(33.752351,-84.492432),(33.756623,-84.376656),
                 (33.680479,-84.375835),(33.756726,-84.421367)])
rows = []
seen = set()
locations = defaultdict(list)
for file in sorted(CACHE.glob('*.json')):
    code = regions[file.stem]
    for uid, raw, lat, lng in json.loads(file.read_text()):
        name = ' '.join(raw.split())
        if uid in seen or exclude.search(name) or name.lower() in generic:
            continue
        if not name or name[0].isdigit() and re.search(r'\b(road|street|drive|avenue|lane)\b',name,re.I):
            continue
        scale = math.cos(math.radians(lat))
        def miles(point):
            return 69 * math.hypot(point[0]-lat, (point[1]-lng)*scale)
        if code in ('NY','GA') and any(miles(p)<0.09 for p in official):
            continue
        key = re.sub(r'[^a-z0-9]', '', name.lower())
        if any(miles(p)<0.08 for p in locations[key]):
            continue
        locations[key].append((lat,lng))
        seen.add(uid)
        city, zipcode = '', ''
        if postal[code]:
            nearest = min(postal[code], key=miles)
            if miles(nearest)<30:
                city, zipcode = nearest[2:]
        rows.append([uid,name,lat,lng,code,city,zipcode])
counts = Counter(row[4] for row in rows)
missing = sorted(set(names)-counts.keys())
print(len(rows), 'named listings;', len(counts), 'regions; missing:', missing)
if '--preview' not in sys.argv and (set(missing)-{'VI','PR'} or not (CACHE/'socal.json').exists() or not (CACHE/'norcal.json').exists()):
    sys.exit('Incomplete state coverage. Check downloads.')
rows.sort(key=lambda row:(names[row[4]],row[5],row[1]))
(DATA.parents[1]/'public'/'usPools.json').write_text('[\n'+',\n'.join(json.dumps(row,ensure_ascii=False) for row in rows)+'\n]\n')
(DATA/'states.json').write_text(json.dumps(names,indent=2,sort_keys=True)+'\n')

# Lookup by five-digit ZIP, including ZIPs without any pool in their boundaries.
centers = {zipcode: [round(lat,3), round(lng,3)] for places in postal.values()
           for lat,lng,_,zipcode in places if len(zipcode)==5}
(DATA/'postalCenters.json').write_text(json.dumps(centers,separators=(',',':'))+'\n')
