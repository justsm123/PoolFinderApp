"""Extract named swim facilities from the US Geofabrik free shapefiles (OSM, ODbL)."""
import concurrent.futures
import io
import json
from pathlib import Path
import struct
import subprocess
import sys
import zipfile
import zlib

CACHE = Path('/tmp/pf-osm')
CACHE.mkdir(exist_ok=True)


def fetch(url, span):
    return subprocess.check_output(['curl','-fsSL','--retry','2','--max-time','150',
        '--max-filesize','120000000','-r',span,url])


def extract(url, info, offset):
    start = info.header_offset + offset
    raw = fetch(url, f'{start}-{start+info.compress_size+500}')
    assert raw[:4] == b'PK\x03\x04'
    pos = 30 + sum(struct.unpack_from('<HH', raw, 26))
    data = zlib.decompress(raw[pos:pos+info.compress_size], -15)
    assert zlib.crc32(data) == info.CRC
    return data


def read_layer(db, shp):
    count, pos, length = struct.unpack_from('<IHH',db,4)
    fields = {}
    cursor = 1
    for off in range(32,pos-1,32):
        key = db[off:off+11].split(b'\0')[0].decode().lower()
        fields[key] = slice(cursor,cursor+db[off+16])
        cursor += db[off+16]
    loc = 100
    for n in range(count):
        size = struct.unpack_from('>I',shp,loc+4)[0]*2
        begin = loc+8
        loc = begin+size
        record = db[pos+n*length:pos+(n+1)*length]
        if record[fields['code']].strip()!=b'2253':
            continue
        name = record[fields['name']].strip().decode('utf8','replace')
        if not name:
            continue
        osm_id = record[fields['osm_id']].strip().decode()
        kind = struct.unpack_from('<I',shp,begin)[0]
        if kind==1:
            x,y=struct.unpack_from('<dd',shp,begin+4)
        elif kind==5:
            west,south,east,north=struct.unpack_from('<dddd',shp,begin+4)
            x,y=(west+east)/2,(south+north)/2
        else:
            continue
        yield [('n' if kind==1 else 'a')+osm_id,name,round(y,6),round(x,6)]


def download(p):
    slug=p['id'].split('/')[-1]
    target=CACHE/(slug+'.json')
    if target.exists():
        return
    try:
        url=p['urls']['shp']
        assert url.startswith('https://download.geofabrik.de/')
        tail=fetch(url,'-65536')
        end=tail.rindex(b'PK\x05\x06')
        length,base=struct.unpack_from('<II',tail,end+12)
        offset=base+length-end
        files=zipfile.ZipFile(io.BytesIO(tail))
        matches=[i for i in files.infolist() if 'pois' in i.filename and i.filename.endswith('.dbf')]
        assert len(matches)==2, files.namelist()
        rows=[]
        for info in matches:
            db=extract(url,info,offset)
            shp=extract(url,files.getinfo(info.filename[:-3]+'shp'),offset)
            rows.extend(read_layer(db,shp))
        assert rows
        target.write_text(json.dumps(rows))
        print(slug,len(rows),flush=True)
    except Exception as error:
        print(slug,repr(error),flush=True)
        return slug


if __name__=='__main__':
    regions=[i['properties'] for i in json.loads(Path('/tmp/pf-index.json').read_text())['features']]
    regions=[p for p in regions if p.get('parent') in ('us','us/california') and p['urls'].get('shp') and not p['id'].startswith('us-')]
    if len(sys.argv)>1:
        regions=[p for p in regions if p['id'] in sys.argv[1:]]
    with concurrent.futures.ThreadPoolExecutor(max_workers=3) as executor:
        failed=list(filter(None,executor.map(download,regions)))
    if failed:
        sys.exit(str(failed))
