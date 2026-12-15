import type {Project} from './catalog';

// Reviewed on the date these destinations joined RMT. The dates refer to
// directory additions, never the projects' launch dates. Each URL is the source.
type Entry={id:string;name:string;initials:string;accent:string;topic:string;kind:string;url:string;label:string;
  tagline:[string,string];description:[string,string];extra?:Project['links']};
const entries:Entry[]=[
 {id:'mintropolis',name:'Mintropolis',initials:'MT',accent:'#64ecbf',topic:'communities',kind:'Experience',
  url:'https://mintropolis.io/',label:'Explore Mintropolis',
  tagline:['Capture the same city in four different lights.','Fotografía la misma ciudad con cuatro luces distintas.'],
  description:['Visit a 3D city and take a photo at dawn, in daylight, at sunset and at night to unlock a postcard. The December 14 release notes also explain how to find the next embassy from your passport.','Visita una ciudad en 3D y haz fotos al amanecer, de día, al atardecer y de noche para desbloquear una postal. Las novedades del 14 de diciembre explican cómo encontrar la siguiente embajada desde el pasaporte.'],
  extra:[{label:'Release notes',url:'https://mintropolis.io/release-notes',type:'Guide'}]},
 {id:'yorozu',name:'Yorozu',initials:'YZ',accent:'#ffb35b',topic:'gaming',kind:'Game guide',
  url:'https://www.yorozu.gg/',label:'Browse the illustrated codex',
  tagline:['Explore a pixel world shaped by its players.','Explora un mundo de píxeles creado por sus jugadores.'],
  description:['Browse the creature art and read how players design new realms. The browser game requires a wallet and a minimum YORO balance to play. Check the current requirements in the guide before entering.','Explora las criaturas y descubre cómo los jugadores diseñan nuevos mundos. Para jugar necesitas una cartera y un saldo mínimo de YORO. Consulta la guía antes de entrar.'],
  extra:[{label:'Traveler’s guide',url:'https://www.yorozu.gg/guide',type:'Guide'},{label:'Play Yorozu',url:'https://play.yorozu.gg/',type:'Game · wallet and token required'}]},
 {id:'pingwallet',name:'PingWallet',initials:'PW',accent:'#6fc7ff',topic:'apps',kind:'Guide',
  url:'https://pingwallet.app/blog/robinhood-chain-wallet-tracker',label:'Read the setup guide',
  tagline:['Get alerts for a public address on just this chain.','Recibe avisos de una dirección pública solo en esta red.'],
  description:['The guide shows how to limit wallet alerts to Robinhood Chain and tell transfers apart from swaps. Alerts use Telegram. Watching a public address requires no private key.','Aprende a limitar avisos a Robinhood Chain y distinguir transferencias de intercambios. Los avisos llegan por Telegram. Puedes observar una dirección pública sin clave privada.']},
 {id:'dexproof',name:'DexProof',initials:'DP',accent:'#b5ff63',topic:'trading',kind:'Tool',
  url:'https://dexproof.app/scan',label:'Open the scanner',
  tagline:['Inspect a token by its contract address.','Inspecciona un token por la dirección del contrato.'],
  description:['Paste a Robinhood Chain token address into the scanner to review pool checks and simulated trading conditions without connecting a wallet. Results can change and cannot guarantee an exit.','Pega la dirección del token de Robinhood Chain para ver los controles del fondo y una simulación sin conectar la cartera. Los resultados pueden cambiar y no garantizan una venta.']},
 {id:'madeonsol',name:'MadeOnSol',initials:'MS',accent:'#c09bff',topic:'trading',kind:'Tool',
  url:'https://madeonsol.com/robinhood/deployer-hunter',label:'Check a deployer',
  tagline:['Find other tokens created by the same address.','Busca otros tokens creados por la misma dirección.'],
  description:['Use a deployer address to check its earlier launches on Robinhood Chain. Compare projects by contract. The site’s labels depend on its own coverage and scoring rules.','Usa la dirección del creador para comprobar sus lanzamientos en Robinhood Chain. Compara proyectos por contrato. Las etiquetas dependen de la cobertura y de los criterios del sitio.']},
 {id:'sounder',name:'Sounder',initials:'SO',accent:'#ff926a',topic:'trading',kind:'Tool',
  url:'https://www.sounderliq.app/',label:'Compare venues',
  tagline:['See how much liquidity sits behind a quote.','Consulta la liquidez que respalda una cotización.'],
  description:['Choose a ticker and compare pool depth across venues. Read the block number beside the quotes to see when the comparison was made. Execution prices can move.','Elige un símbolo y compara la profundidad de los fondos en varios mercados. El número de bloque indica cuándo se hizo la comparación. Los precios pueden cambiar.'],
  extra:[{label:'Methodology',url:'https://www.sounderliq.app/docs',type:'Guide'}]},
 {id:'truehold',name:'TrueHold',initials:'TH',accent:'#70e2e8',topic:'trading',kind:'Tool',
  url:'https://www.truehold.xyz/stocks/chain/robinhood-chain',label:'Look up a ticker',
  tagline:['Match a stock token to its contract and pools.','Encuentra el contrato y los fondos de una acción tokenizada.'],
  description:['Search for a ticker on Robinhood Chain and compare its contract address with your source. Check which pools the dashboard found before interpreting a displayed price.','Busca un símbolo en Robinhood Chain y compara la dirección del contrato con tu fuente. Revisa qué fondos encontró el panel antes de interpretar el precio.']},
];
export const scoutProjects:Project[]=entries.map(({id,name,initials,accent,topic,kind,url,label,tagline,description,extra})=>({
 id,slug:id,name,initials,accent,website:new URL(url).origin+'/',launchUrl:url,launchLabel:label,listedAt:'2026-12-15',
 links:[{label,url,type:id==='yorozu'?'Guide':kind},...extra??[]],tagline:tagline[0],description:description[0],
 category:topic==='gaming'?'Games':topic==='communities'?'Community':'Tools',classification:{primary:topic,secondary:[],labels:{}},
 cover:'/projects/scout-'+id+'.svg',coverAspectRatio:1,coverFit:'contain',claimed:false,source:'curated',sourceStatus:'confirmed'
}));
export const scoutCopy=Object.fromEntries(entries.map(({id,tagline,description})=>[id,{tagline,description}]));
