import registry from './briefing-assets.json';

// Static editorial assets, reviewed 2026-12-12 UTC. See public/discovery-icons/SOURCES.md.
// Supply ticker only for registry records. An arbitrary launch symbol never identifies a brand.
const images=new Map<string,string>();
const covered=new Set('AAOI AAPL ABCL ADBE AEHR AEIS ALAB AMAT AMBA AMC AMD AMKR AMZN ANET ANT APLD APP ASML ASTS AUR AVAV AVGO AXON AXTI BA BABA BB BE BMNR BND BULL CBRS CCL CEG CELH CIEN CLOV CLS CLSK CMG COHR COIN COST CRCL CRDO CRM CRWD CRWV CSCO CTSH CVNA DASH DDOG DELL DIS DJT DOCN DPZ ELF EWT EWY F FICO FIG FISV FIX FLNC FLY FTNT FUTU GDX GE GEV GLD GLW GLXY GME GOOGL HIMS HPE HWM IBM IBRX INDA INFQ INOD INTC INTU IONQ JBL JNJ JOBY JPM KLAC KO KSS KTOS LHX LITE LLY LMT LRCX LULU LUNR MCD MDB META MNST MPWR MRNA MRVL MSFT MSTR MTSI MU MXL NAVN NBIS NET NFLX NNE NOW NU NVDA NVTS OKLO ON ONTO ORCL P PANW PATH PENG PEP PFE PL PLTR POET POWL PR PWR PYPL QBTS QCOM QQQ RBLX RDDT RDW RGTI RIVN RKLB RUN SATS SBUX SCHD SGOV SHOP SHY SIMO SKHY SLV SMCI SMH SMR SNAP SNDK SNOW SOFI SOUN SOXX SPCX SPMO SPY TE TEAM TEM TER TSEM TSLA TSM TTD TTEQ TTWO UBER UMC UNH UPS USAR USO V VICR VRT VSAT VST VTI WDAY WDC WULF WYFI XLK XNDU XOM ZETA ZM ZS'.split(' '));
for(const {ticker,address} of registry.records){
 if(!covered.has(ticker))continue;
 const ext=['P','SPCX','BA'].includes(ticker)?'ico':ticker==='IBRX'?'webp':'png';
 const path='/discovery-icons/'+ticker+'.'+ext;
 images.set(ticker,path);
 images.set(address,path);
}
for(const id of ['blockscout','chainlist','defillama','dexscreener','geckoterminal','growthepie','hood-dev','morpho','noxa','pons','uniswap','usdg','weth']){
 images.set(id,'/discovery-icons/'+id+'.png');
}
images.set('locker','/discovery-icons/noxa.png');
images.set('multisea','/app-center/multisea/icon-f544b893.webp');
images.set('hoodscan','/discovery-icons/hoodscan.webp');

export function discoveryIcon(key:string):string|undefined{
 const raw=key.trim();
 const role=raw.toLowerCase().replace(/^app-/,'');
 return images.get(role)??images.get(raw.toUpperCase());
}
