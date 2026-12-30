"""Refresh the public facility snapshot. Cache completed batches across retries."""
from pathlib import Path
import json
import re
import subprocess
import sys
import time

root = Path(__file__).resolve().parents[1]
cache = Path(sys.argv[1])
cache.mkdir(parents=True, exist_ok=True)
rows = json.loads((root/'public/usPools.json').read_text())
facts = {}


def download(path, url, *args):
    if not path.exists():
        time.sleep(15)
        raw = subprocess.check_output(['curl', '-A', 'PoolFinderDirectory/1.0 (public swimming facility metadata import)',
            '-fsSL', '--max-time', '90', *args, url])
        result = json.loads(raw)
        if isinstance(result, dict) and result.get('remark'):
            raise ValueError(result['remark'])
        path.write_bytes(raw)
    return json.loads(path.read_text())


def extract(tags):
    item = {}
    if tags.get('leisure') == 'water_park':
        item['kind'] = 'Water park'
    subtype = tags.get('swimming_pool')
    kinds = {'wave_pool':'Wave pool','wading':'Wading pool','kids':'Children’s pool',
             'plunge':'Plunge pool','lap':'Lap pool','diving':'Diving pool'}
    if subtype in kinds:
        item['kind'] = kinds[subtype]
    features = []
    for key in ('location', 'swimming_pool'):
        if tags.get(key) in ('indoor','outdoor'):
            features.append(tags[key].title())
    for key,label in [('heated','Heated'),('lit','Lighting'),('wheelchair','Wheelchair access'),
                      ('lifeguard','Lifeguard'),('covered','Covered')]:
        if tags.get(key) == 'yes':
            features.append(label)
    length = tags.get('length','')
    if re.fullmatch(r'\d{1,3}(?:\.\d+)?\s*m?',length):
        features.append(length.rstrip('m ').strip()+' m long')
    if features:
        item['features'] = list(dict.fromkeys(features))
    access = {'private':'Private access','customers':'Customers only','no':'No public access',
              'permit':'Permit required','members':'Members only','residents':'Residents only',
              'permissive':'Access by permission','yes':'Public access','public':'Public access'}
    if tags.get('access') in access:
        item['access'] = access[tags['access']]
    if tags.get('fee') in ['yes','no']:
        item['pricing'] = 'Admission fee applies' if tags['fee']=='yes' else 'Free'
    if tags.get('addr:housenumber') and tags.get('addr:street'):
        item['street'] = tags['addr:housenumber']+' '+tags['addr:street']
        if tags.get('addr:city'):
            item['city'] = tags['addr:city']
        if tags.get('addr:postcode'):
            item['zip'] = tags['addr:postcode']
    phone = tags.get('phone') or tags.get('contact:phone','')
    if re.fullmatch(r'[+()0-9 .-]{10,24}',phone):
        item['phone'] = phone
    site = tags.get('website') or tags.get('contact:website','')
    if re.fullmatch(r'https://[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}(/[^\s]*)?',site):
        item['site'] = site
    if tags.get('opening_hours'):
        item['hours'] = tags['opening_hours']
    return item


for start in range(0,len(rows),300):
    batch = {row[0]:row for row in rows[start:start+300]}
    query = '[out:json][timeout:40];('
    for prefix,kind in [('a','way'),('n','node')]:
        ids = [key[1:] for key in batch if key.startswith(prefix)]
        if ids:
            query += kind+'(id:'+','.join(ids)+');'
    data = download(cache/f'pfpublic{start}.json','https://overpass-api.de/api/interpreter',
                    '-G','--data-urlencode','data='+query+');out center;')
    for obj in data['elements']:
        key = ('a' if obj['type']=='way' else 'n')+str(obj['id'])
        tags = obj.get('tags',{})
        point = obj.get('center',obj)
        _,name,lat,lng,*_ = batch[key]
        if tags.get('leisure') not in ('swimming_pool','water_park'):
            continue
        if ' '.join(tags.get('name','').split()) != name or max(abs(point['lat']-lat),abs(point['lon']-lng))>.001:
            continue
        item = extract(tags)
        if item:
            facts['osm-'+key] = item
    print(start,len(facts),flush=True)

nyc = download(cache/'nycfacts','https://data.cityofnewyork.us/resource/y5rm-wagw.json')
types = {row['system']:row['pooltype'] for row in nyc if row.get('pooltype')}
(root/'src/data/nycTypes.json').write_text(json.dumps(types,indent=2,sort_keys=True)+'\n')
(root/'public/osmFacts.json').write_text(json.dumps(facts,ensure_ascii=False,sort_keys=True)+'\n')
