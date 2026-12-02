import {hoodSurvivorsMarket,chainSocietyMarket} from './release003-projects';
import {approvedMarkets} from './market-intelligence';

export type DirectoryFloorMarket = {projectId:string;slug:string;contract:string};
export const directoryFloorRequestBudget=24;

// Marketplace identifiers reviewed independently of the sales and trend cohort.
// The first pass on a legacy cache includes these additions. Later passes rotate
// through all reviewed collections without increasing the per-run request budget.
export const directoryFloorMarkets:readonly DirectoryFloorMarket[]=[
 approvedMarkets[0],
 {projectId:'vamps',slug:'vampsonchain',contract:'0x93a3ecadfe057b695fe3a98bbd4fd3e4557ca55d'},
 {projectId:'guns-of-the-hood',slug:'guns-of-the-hood',contract:'0x1d3f3b153533bde7912da634b38ab50b3b90456d'},
 {projectId:'digital-humans',slug:'digitalhumans',contract:'0xd6889961584a42dc5d8196bd82a4c6d0f2b684c5'},
 {projectId:'rh-machines',slug:'rhmachines',contract:'0x8c71d170fbd94bcba93bb08fc2cfd0e8620cd9ce'},
 {projectId:'toys-rh',slug:'toysrh',contract:'0x3001c2f15147e7dc82e7afc7adf6fccc257ff85e'},
 {projectId:'hex-lings',slug:'hex-lings',contract:'0x506db44575fd9cd7e90b56f26fc26dae0ff85d85'},
 {projectId:'rektobear',slug:'rektobear',contract:'0xc0c986fded8545c16c9befe78af1913b4da67b67'},
 hoodSurvivorsMarket,chainSocietyMarket,
 ...approvedMarkets.slice(1),
];

export function directoryFloorBatch(next?:string){
 const start=Math.max(0,directoryFloorMarkets.findIndex(pin=>pin.projectId===next));
 const count=Math.min(directoryFloorRequestBudget,directoryFloorMarkets.length);
 const rotated=[...directoryFloorMarkets.slice(start),...directoryFloorMarkets.slice(0,start)];
 return {pins:rotated.slice(0,count),nextAfter:(requests:number)=>rotated[requests%directoryFloorMarkets.length].projectId};
}
