import {RmtOperationsNav} from './RmtOperationsNav';
import './rmt-public-operations.css';

export function LammbMiningNav({owner=false}:{owner?:boolean}){
 return <RmtOperationsNav active="mining" owner={owner}/>;
}
