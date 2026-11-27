import {execFileSync} from 'node:child_process';
import {createRequire} from 'node:module';
import {performance} from 'node:perf_hooks';
import {build} from 'esbuild';
const ref=process.argv[2];
const {outputFiles:[bundle]}=await build({
 stdin:{contents:"export * from './lib/project-discovery'; export {seedProjects} from './lib/catalog';",resolveDir:process.cwd()},
 bundle:true,platform:'node',format:'cjs',write:false,
 plugins:ref?[{name:'baseline',setup(b){b.onLoad({filter:/[\\/]lib[\\/]project-(discovery|search)\.ts$/},arg=>({
  loader:'ts',contents:execFileSync('git',['show',ref+':lib/'+arg.path.split(/[\\/]/).at(-1)],{encoding:'utf8'})
 }));}}]:[],
});
const module={exports:{}};new Function('module','exports','require',bundle.text)(module,module.exports,createRequire(import.meta.url));
const {seedProjects,discoverProjects,rankDiscoveryProjects,paginateDiscoveryProjects}=module.exports;
const prefixes=['r','re','rek','rekt','rektobear','a','ap','ape','suited','gaming','nft','coleccionables','@diggy','@suited','0x123'];
const queries=['en','es'].flatMap(language=>prefixes.map(query=>({language,query,sort:'relevance'})));
function workload(){
 let checksum=0;
 for(const opts of queries){
  if(rankDiscoveryProjects){
   const rank=rankDiscoveryProjects(seedProjects,opts);
   checksum+=paginateDiscoveryProjects(rank).total+rank.slice(0,5).length;
  }else checksum+=discoverProjects(seedProjects,opts).total+discoverProjects(seedProjects,{...opts,pageSize:5}).items.length;
 }
 return checksum;
}
for(let i=0;i<35;i++)workload();
const times=[];let checksum=0;
for(let i=0;i<7;i++){const start=performance.now();for(let n=0;n<100;n++)checksum+=workload();times.push(performance.now()-start);}
times.sort((a,b)=>a-b);
console.log(JSON.stringify({catalogSize:seedProjects.length,queries:queries.length,medianMsPerQuery:Math.round(times[3]/(100*queries.length)*1000)/1000,checksum,ref:ref??'working tree'}));
