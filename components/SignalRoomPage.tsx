import {RmtOperationsNav} from './RmtOperationsNav';
import {SignalRoom} from './SignalRoom';
import './rmt-public-operations.css';

export function SignalRoomPage({es=false}:{es?:boolean}){
 return <main id="operations-content" tabIndex={-1} className="rmt-ops-shell ops-workspace" lang={es?'es':'en'}>
  <RmtOperationsNav es={es} active="signal"/>
  <SignalRoom language={es?'es':'en'}/>
 </main>;
}
