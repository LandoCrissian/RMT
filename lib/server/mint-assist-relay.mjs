const betaOrigin = 'https://lammb-mint-assist.wise-elf-8473.chatgpt.site';
const routePrefix = '/mint-assist';
const bridgePrefix = '/rmt-owner-bridge';
const MAX_BODY = 8192;
const postRoutes = new Set(['commission','status','targets','draft','schedule','job'].map(name=>'/api/scheduling/'+name));
const getTypes = new Map(Object.entries({
  '/':'text/html','/styles.css':'text/css','/app.mjs':'text/javascript','/schedule.mjs':'text/javascript',
  '/framework-wallet.mjs':'text/javascript','/chain.mjs':'text/javascript','/rmt-mark.png':'image/png',
  '/dm-sans.woff2':'font/woff2','/manrope.woff2':'font/woff2','/api/art':'image/',
  '/api/radar':'application/json','/api/genesis-balance':'application/json','/api/testnet-delivery':'application/json',
}));
const secure = {
  'cache-control':'private, no-store, max-age=0','cdn-cache-control':'no-store','cloudflare-cdn-cache-control':'no-store',
  'x-robots-tag':'noindex, noarchive','x-content-type-options':'nosniff','x-frame-options':'DENY',
  'referrer-policy':'no-referrer','cross-origin-resource-policy':'same-origin',
  'content-security-policy':"default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data:; connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'; object-src 'none'",
};
const json = (error,status) => Response.json({error},{status,headers:secure});
const token = value => typeof value==='string' && /^[a-zA-Z0-9._~+\/=!-]{16,4096}$/.test(value);
const escape = value=>value.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
function gate(state,es,signIn) {
  const title=es?'Mint Assist para el propietario':'Mint Assist for the owner';
  const detail=state===403?(es?'Esta cuenta no es la del propietario de RMT.':'This is not the RMT owner account.')
    :state===503?(es?'El programador no está disponible en este momento. Vuelve a intentarlo.':'The scheduler could not be reached. Try again shortly.')
    :(es?'Accede con tu cuenta de RMT para programar mints de prueba.':'Sign in with your RMT account to schedule testnet mints.');
  const action=state===503?(es?'Volver a intentar':'Try again'):(es?'Abrir mi cuenta de RMT':'Open my RMT account');
  const href=state===503?'./'+(es?'?lang=es':''):signIn;
  const html='<!doctype html><html lang="'+(es?'es':'en')+'"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#0e1112"><title>Mint Assist | RMT</title><style>body{margin:0;min-height:100svh;display:grid;place-items:center;background:#0e1112;color:#f4f6ef;font:16px/1.55 system-ui}main{box-sizing:border-box;width:min(100%,36rem);padding:1.5rem}h1{font-size:clamp(2.2rem,8vw,3.3rem);letter-spacing:-.05em;line-height:1.05;margin:.5rem 0 1rem}strong,a{color:#caff00}a{display:inline-flex;align-items:center;min-height:44px;margin-right:1rem}p{color:#bec5bc}</style><main><strong>RMT · ROBINHOOD TESTNET</strong><h1>'+title+'</h1><p>'+detail+'</p><a href="'+escape(href)+'">'+action+'</a><a href="'+(es?'/es':'')+'/mint-radar">'+(es?'Radar de acuñación':'Mint Radar')+'</a></main></html>';
  return new Response(html,{status:state,headers:{...secure,'content-type':'text/html; charset=utf-8'}});
}
async function boundedBody(request){
  const stream=request.body?.getReader();
  if(!stream)return null;
  const pieces=[];let size=0;
  try{
    const length=request.headers.get('content-length');
    if(length!==null&&(!/^\d+$/.test(length)||Number(length)>MAX_BODY))return null;
    while(true){
      const {value,done}=await stream.read();if(done)break;
      size+=value.byteLength;if(size>MAX_BODY)return null;
      pieces.push(value);
    }
    const result=new Uint8Array(size);
    let i=0;for(const piece of pieces){result.set(piece,i);i+=piece.byteLength;}
    return result;
  }finally{void stream.cancel().catch(()=>{});}
}
/** @param {Request} request @param {{RMT_MINT_ASSIST_SITES_TOKEN?:string,RMT_MINT_ASSIST_BRIDGE_SECRET?:string}} env
 * @param {(request:Request)=>Promise<number>} authorize @param {(path:string)=>string} signInHref @param {typeof fetch} fetcher */
export async function relayMintAssist(request,env,authorize,signInHref,fetcher=fetch) {
  const url=new URL(request.url), path=url.pathname;
  if (path!==routePrefix&&!path.startsWith(routePrefix+'/'))return null;
  if(path===routePrefix&&request.method==='GET')return new Response(null,{status:308,headers:{...secure,location:routePrefix+'/'+(url.searchParams.get('lang')==='es'?'?lang=es':'')}});
  const sub=path.slice(routePrefix.length),html=sub==='/'&&request.method==='GET';
  const es=url.searchParams.get('lang')==='es';
  const signIn=()=>signInHref(routePrefix+'/'+(es?'?lang=es':''));
  const post=request.method==='POST';
  const expected=post?(postRoutes.has(sub)?'application/json':null):request.method==='GET'?getTypes.get(sub):null;
  if(!expected)return json('not_found',404);
  if(url.search.length>2048)return json('invalid_input',400);
  if(post&&(request.headers.get('origin')!==url.origin||request.headers.get('content-type')?.split(';')[0]!=='application/json'))return json('invalid_origin',403);
  const status=await authorize(request);
  if (status!==200) return html?gate(status===403?403:401,es,signIn()):json('owner_required',status===403?403:401);
  const secret=env.RMT_MINT_ASSIST_BRIDGE_SECRET,bearer=env.RMT_MINT_ASSIST_SITES_TOKEN;
  const unavailable=()=>html?gate(503,es,signIn()):json('scheduler_unavailable',503);
  if(!secret||!/^[0-9a-f]{64}$/.test(secret)||!token(bearer))return unavailable();
  try{
    const body=post?await boundedBody(request):undefined;
    if(post&&!body)return json('invalid_input',413);
    const target=new URL(bridgePrefix+sub,betaOrigin);
    if(!html&&!post)target.search=url.search;
    const headers=new Headers({'OAI-Sites-Authorization':'Bearer '+bearer,'x-rmt-mint-bridge':secret,'accept':expected==='image/'?'image/*':expected});
    if(post){headers.set('origin',betaOrigin);headers.set('content-type','application/json');}
    const upstream=await fetcher(target,{method:request.method,headers,body,redirect:'manual',signal:AbortSignal.timeout(24000)});
    if(upstream.redirected||upstream.status<200||upstream.status>=500||(upstream.status>=300&&upstream.status<400))return unavailable();
    const type=upstream.headers.get('content-type')||'';
    if(!upstream.ok && !post && expected==='application/json' && type.startsWith(expected)){
      return new Response(upstream.body,{status:upstream.status,headers:{...secure,'content-type':type}});
    }
    if(!type.startsWith(expected)||(html&&!upstream.ok))return unavailable();
    const headersOut=new Headers({...secure,'content-type':type});
    const csp=upstream.headers.get('content-security-policy');
    if(csp)headersOut.set('content-security-policy',csp);
    return new Response(upstream.body,{status:upstream.status,headers:headersOut});
  }catch{return unavailable();}
}
