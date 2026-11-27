import collections, concurrent.futures, json, re, statistics, subprocess, sys, urllib.parse
base=sys.argv[1].rstrip('/')
paths=['/','/es','/projects/rektobear','/es/projects/rektobear','/mint-radar','/es/mint-radar','/operations','/es/operations']
def get(p):
 r=subprocess.run(['curl','-fsS','--compressed','--max-time','18','-w','\n%{json}','--url',urllib.parse.urljoin(base,p)],capture_output=True)
 if r.returncode:return None
 html,info=r.stdout.rsplit(b'\n',1)
 return html.decode(errors='replace'),json.loads(info)
pattern=re.compile(r'(?:href|src)=["\'](/_next/static/[^"\']+\.(?:js|css))["\']')
def route(p):
 runs=[x for _ in range(3) if (x:=get(p))]
 if not runs:return p,None
 html,info=runs[-1]; urls=sorted(set(pattern.findall(html)))
 return p,dict(htmlBytes=info['size_download'],medianTtfbMs=round(1000*statistics.median(y['time_starttransfer'] for _,y in runs)),assetPaths=urls)
with concurrent.futures.ThreadPoolExecutor(max_workers=5) as q:
 rows=dict(q.map(route,paths))
 assets=sorted({u for row in rows.values() if row for u in row['assetPaths']})
 sizes={}
 def asset(u):
  r=get(u);return u,r[1]['size_download'] if r else None
 for u,n in q.map(asset,assets):sizes[u]=n
for row in rows.values():
 if row:
  for ext in ['js','css']:
   urls=[u for u in row['assetPaths'] if u.endswith(ext)]
   row[ext]=dict(count=len(urls),bytes=sum(sizes[u] or 0 for u in urls),failed=sum(sizes[u] is None for u in urls))
print(json.dumps(rows,indent=2))
