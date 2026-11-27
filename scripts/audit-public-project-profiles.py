import sys,json,subprocess,concurrent.futures,urllib.parse
from html.parser import HTMLParser
site=sys.argv[2].rstrip('/') if len(sys.argv)>2 else 'https://rmt-hub.wise-elf-8473.chatgpt.site'
def get(url): return subprocess.check_output(['curl','-fsS','--max-time','15',url]).decode()
class Page(HTMLParser):
 def __init__(self,h):
  super().__init__();self.meta={};self.links={};self.intent=[];self.imgs=[];self.feed(h)
 def handle_starttag(self,t,a):
  a=dict(a)
  if t=='meta':self.meta[a.get('property') or a.get('name')]=a.get('content')
  if t=='link' and a.get('rel')=='canonical':self.links['canonical']=a.get('href')
  if t=='a' and a.get('href','').startswith('https://x.com/intent/post'):self.intent.append(dict(urllib.parse.parse_qsl(urllib.parse.urlsplit(a['href']).query)))
  if t=='img' and 'project-hero-image' in a.get('class',''):self.imgs.append(a.get('src'))
catalog=json.loads(get(site+'/api/catalog'))['projects']
def inspect(item):
 project,es=item;s=('/es' if es else '')+'/projects/'+project['slug'];h=get(site+s);p=Page(h);m=p.meta;canonical='https://rmtlaunch.fun'+s
 creator=m.get('twitter:creator');expected='@'+urllib.parse.urlsplit(project.get('officialXProfile','')).path.strip('/') if project.get('officialXProfile') else None
 if expected and expected.lower()=='@rmtlaunch':expected=None
 image=m.get('og:image');image_alt=m.get('og:image:alt')
 name=project['name'];draft=('Explora ' if es else 'Explore ')+name+(' ('+expected+')' if expected else '')+(' en RMT.' if es else ' on RMT.')
 checks={'canonical':p.links.get('canonical')==m.get('og:url')==canonical,'description':bool(m.get('description') and m.get('og:description') and m.get('twitter:description')),'og_title':m.get('og:title')==m.get('twitter:title')==name+' | RMT','image':bool(image and image.startswith('https://rmtlaunch.fun/') and image==m.get('twitter:image') and image_alt and m.get('twitter:card')=='summary_large_image'),'creator':creator==expected,'intent':any(x.get('text')==draft and x.get('url')==canonical for x in p.intent),'hero':bool(p.imgs)}
 return dict(slug=project['slug'],es=es,creator=creator,image=image,hero=p.imgs,checks=checks)
with concurrent.futures.ThreadPoolExecutor(max_workers=10) as ex: rows=list(ex.map(inspect,[(p,es) for p in catalog for es in (False,True)]))
assets=set(x for r in rows for x in [r['image'],*r['hero']] if x)
def asset(url):
 parts=urllib.parse.urlsplit(url);path=parts.path+('?' + parts.query if parts.query else '');out=subprocess.check_output(['curl','-sS','--max-time','15','-o','/dev/null','-w','%{http_code} %{content_type}',site+path],text=True)
 return url,out
with concurrent.futures.ThreadPoolExecutor(max_workers=8) as ex: statuses=dict(ex.map(asset,assets))
data=dict(profiles=len(catalog),rows=rows,assets=statuses)
with open(sys.argv[1],'w') as f:json.dump(data,f,ensure_ascii=False,indent=2)
failed=[(r['slug'],r['es'],[k for k,v in r['checks'].items() if not v]) for r in rows if not all(r['checks'].values())]
print(dict(projects=len(catalog),localized_pages=len(rows),distinct_artworks=len(assets),failed=failed,nonimages=[r for r in statuses.items() if not r[1].startswith('200 image/')]))

if failed or any(not v.startswith("200 image/") for v in statuses.values()):sys.exit(1)
