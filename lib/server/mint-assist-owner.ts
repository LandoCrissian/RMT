import { isAdministrator } from './auth';
import { cookieValue, sessionCookie } from './firebase-auth';
import { identity, runtime } from './runtime';
import { signInHref } from '../account-navigation';
import { relayMintAssist, type MintAssistEnv } from './mint-assist-relay.mjs';

async function authorizeOwner(request:Request) {
  // Wallet writes never inherit a delegated RMT role or a forwarded identity header.
  if (!cookieValue(request, sessionCookie)) return 401;
  try {
    const user = await identity(request);
    if (!user || user.provider !== 'firebase') return 401;
    return user.emailVerified && !user.suspended && isAdministrator(user.userId, runtime().RMT_ADMIN_USER_IDS) ? 200 : 403;
  } catch {
    return 401;
  }
}
export function mintAssistResponse(request:Request, env:MintAssistEnv) {
  return relayMintAssist(request,env,authorizeOwner,signInHref);
}
