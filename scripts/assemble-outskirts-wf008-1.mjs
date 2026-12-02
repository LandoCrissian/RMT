import {cpSync,existsSync,mkdtempSync,readdirSync,readFileSync,rmSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {parse} from '@babel/parser';

// The owner gallery, save namespace and QA interface are not public content.
// Inputs are the approved, already compiled owner v4 and community v1.
const [privatePath,publicPath,destPath]=process.argv.slice(2);
if(!privatePath||!publicPath||!destPath)throw new Error('Usage: node scripts/assemble-outskirts-wf008-1.mjs <owner-dist> <WF008-v1-public-dir> <output-dir>');
const owner=resolve(privatePath),community=resolve(publicPath),dest=resolve(destPath);
if(dest===owner||dest===community||existsSync(dest))throw new Error('Output directory must be new and separate.');
const oldEntry='index-BlVjKKlE.js',ownerEntry='index-BnZJE-3s.js',startupCss='index-i32veshF.css',runtimeCss='index-CQV35mc9.css';
const publicEntry='wf008-1-community-start.js',runtimeEntry='wf008-1-community-game.js';
const rewrite=(s,before,after,count=1)=>{
 if(s.split(before).length-1!==count)throw new Error('Unexpected compiled source anchor: '+before.slice(0,110));
 return s.replaceAll(before,()=>after);
};
const sha=s=>createHash('sha256').update(s).digest('hex');
const load=(root,file)=>readFileSync(join(root,file),'utf8');
const scratch=mkdtempSync(join(tmpdir(),'rmt-outskirts-release-'));
try{
 const ownerHtml=load(owner,'index.html');
 const ownerJs=load(owner,'assets/'+ownerEntry);
 const communityJs=load(community,'assets/'+oldEntry);
 const art=join(scratch,'build');
 cpSync(join(owner,'assets'),join(art,'assets'),{recursive:true});
 cpSync(join(community,'licenses'),join(art,'licenses'),{recursive:true});
 cpSync(join(community,'assets',startupCss),join(art,'assets',startupCss));
 const parsed=parse(ownerJs,{sourceType:'module'});
 const filtered=parsed.program.body.filter(n=>n.type==='FunctionDeclaration'&&['Ng','Wx'].includes(n.id?.name));
 if(filtered.length!==2||!filtered.find(n=>n.id.name==='Ng'&&ownerJs.slice(n.start,n.end).includes('navigator.locks'))||!filtered.find(n=>n.id.name==='Wx'&&ownerJs.slice(n.start,n.end).includes('window.foundry')))throw new Error('Unexpected owner bridge anchors.');
 let runtime=ownerJs;
 for(const n of filtered.sort((a,b)=>b.start-a.start))runtime=runtime.slice(0,n.start)+runtime.slice(n.end);
 runtime='import{bQ as communitySaveLock,c1 as communityResume,bM as communityFeedback}from"./'+publicEntry+'";\n'+runtime;
 for(const [oldKey,newKey] of [['lammbs.outskirts.wf001.save.v1','lammbs.outskirts.community.v1.save'],['lammbs.outskirts.wf001.pref.v1','lammbs.outskirts.community.v1.prefs']])runtime=rewrite(runtime,oldKey,newKey);
 runtime=rewrite(runtime,'const $a=await Ng(ur,T0==="es")','const $a=communitySaveLock');
 runtime=rewrite(runtime,'const el=new URLSearchParams(location.search),gr=el.has("evidence"),di=gr?Ve(Number(el.get("revision")??"2"),0,2):2,','const di=2,');
 runtime=rewrite(runtime,'Cl=gr&&el.get("tier")||Ai.tier','Cl=Ai.tier');
 runtime=rewrite(runtime,'!S0&&!gr&&','!S0&&');
 runtime=rewrite(runtime,'!gr||!el.has("nobanner")?(C.phase==="brief"&&!fc&&li("intro"),C.phase==="failed"&&li("failed")):qt.focus({preventScroll:!0}),Wx()','C.phase==="brief"&&!fc&&li("intro"),C.phase==="failed"&&li("failed")');
 runtime=rewrite(runtime,'us.startsWith("Mobile")&&!gr&&','us.startsWith("Mobile")&&');
 runtime=rewrite(runtime,'location.reload()','communityResume()',3);
 runtime=rewrite(runtime,'${Ie(l.touchHelp)}</p></details></div>','${Ie(l.touchHelp)}</p></details><div class="feedback-station">${communityFeedback(this.lang)}</div></div>');
 // Owner v4 does not carry the already-public overhead gantry correction.
 // Retain the public centerline placement, terrain seating and collision.
 const oldRail='const p=-7.55,g=-35.9,m=te(p,g);for(const b of[-4.5,4.5]){s.beam([p+b,m,g],[p+b,m+7.1,g],.38,.36,[.74,.67,.44]),n.box(p+b,m+.18,g,.97,.66,1.05,[.73,.7,.52]),this.collision.add(De(p+b,g,.79,.84,m,m+8));for(let v=0;v<5;v++)s.box(p+b+(b<0?.32:-.32),m+1.3+v*.57,g,.7,.064,.27,[.79,.72,.52])}';
 const newRail='const g=-35.9,p=Nc(g),m=te(p,g);for(const b of[-4.5,4.5]){const v=p+b,w=An(v,g),landing=w+.51;n.box(v,w+.18,g,.97,.66,1.05,[.73,.7,.52]),s.beam([v,landing,g],[v,m+7.1,g],.38,.36,[.74,.67,.44]),this.collision.add(De(v,g,.97,1.05,w-.15,landing)),this.collision.add(De(v,g,.38,.36,landing,m+7.1));for(let rung=0;rung<5;rung++)s.box(v+(b<0?.32:-.32),w+1.3+rung*.57,g,.7,.064,.27,[.79,.72,.52])}';
 runtime=rewrite(runtime,oldRail,newRail);
 runtime=rewrite(runtime,'this.look.sign("RETURN LINE","CONTROL POST   /   04",p,m+6.61,g-.29,2.62,.65,0,"warning");','for(const side of[-1,1])this.look.sign("RETURN LINE","CONTROL POST   /   04",p,m+6.61,g+side*.29,2.62,.65,side<0?0:Math.PI,"warning");');
 const models={};
 for(const tier of ['desktop','mobile']){
  const previous='wf008-character-'+tier+'.glb',bytes=readFileSync(join(owner,'assets',previous)),digest=sha(bytes);
  const name='wf008-1-character-'+tier+'-'+digest.slice(0,12);
  writeFileSync(join(art,'assets',name+'.glb'),bytes);
  rmSync(join(art,'assets',previous));
  models[tier]={name,digest};
 }
 runtime=rewrite(runtime,'this.model==="lark-wf008"?"wf008-character-"+(this.art.tier.startsWith("Mobile")?"mobile":"desktop"):this.model,t=await Pc(bt(e+".glb"),this.scene);',
  'this.model==="lark-wf008"?(this.art.tier.startsWith("Mobile")?"'+models.mobile.name+'":"'+models.desktop.name+'"):this.model,t=await Pc(bt(e+".glb"),this.scene);');
 let launcher=rewrite(communityJs,'main-Dn34G9_j.js',runtimeEntry,2);
 launcher=rewrite(launcher,'main-CQV35mc9.css',runtimeCss);
 launcher=rewrite(launcher,'.then(s=>s.aw)','');
 launcher=rewrite(launcher,'edition:"WF008 ·','edition:"WF008.1 ·',2);
 const html=rewrite(load(community,'index.html'),oldEntry,publicEntry);
 // Preserve the public menu's lazy load, save lock and language handling.
 if(!ownerHtml.includes(ownerEntry)||!ownerHtml.includes(runtimeCss))throw new Error('Unexpected owner manifest.');
 if(/window\.foundry|sourceRigNodes|stopRecording|wf001\.(save|pref)|Open the owner link|el\.get\("(tier|revision)"\)|el\.has\("(evidence|nobanner)"\)/.test(runtime))throw new Error('Owner-only data survived assembly.');
 parse(runtime,{sourceType:'module'});
 parse(launcher,{sourceType:'module'});
 rmSync(join(art,'assets',ownerEntry));
 writeFileSync(join(art,'assets',runtimeEntry),runtime);
 writeFileSync(join(art,'assets',publicEntry),launcher);
 writeFileSync(join(art,'index.html'),html);
 const credits=join(art,'licenses','credits.txt');
 writeFileSync(credits,readFileSync(credits,'utf8').replace('WF008 Community Playtest','WF008.1 Community Playtest'));
 for(const name of readdirSync(join(art,'assets')).filter(n=>n.endsWith('.js'))){
  for(const match of load(art,'assets/'+name).matchAll(/["']\.\/([a-zA-Z0-9_.-]+\.js)["']/g))if(!existsSync(join(art,'assets',match[1])))throw new Error(name+' refers to missing '+match[1]);
 }
 cpSync(art,dest,{recursive:true});
 console.log(JSON.stringify({ownerRuntimeSha256:sha(ownerJs),communityLauncherSha256:sha(communityJs),publicRuntimeSha256:sha(runtime),publicLauncherSha256:sha(launcher),models}));
}finally{rmSync(scratch,{recursive:true,force:true});}
