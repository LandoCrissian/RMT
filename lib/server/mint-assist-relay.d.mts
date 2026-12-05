export type MintAssistEnv = {RMT_MINT_ASSIST_SITES_TOKEN?:string; RMT_MINT_ASSIST_BRIDGE_SECRET?:string};
export function relayMintAssist(request:Request,env:MintAssistEnv,authorize:(request:Request)=>Promise<number>,signInHref:(path:string)=>string,fetcher?:typeof fetch):Promise<Response|null>;
