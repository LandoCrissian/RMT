import {RmtOperationsNav} from './RmtOperationsNav';
import './rmt-public-operations.css';

export function LammbMiningNav({owner=false,es=false}:{owner?:boolean;es?:boolean}){
 return <RmtOperationsNav active="mining" owner={owner} es={es}/>;
}
