/** Closed testing (owner decision 2026-12-25): the app opens only for signed-in players. Set to false to let guests in again. */
export const ACCOUNT_REQUIRED = true;

/** Screens that open without an account: the first screen, sign-in and sign-up, and the password reset. */
const OPEN = /^\/(?:welcome|auth(?:\/.*)?)$/;

export interface GateInput {
  /** Accounts can work in this build at all. */
  available: boolean;
  /** The stored session was read. */
  ready: boolean;
  signedIn: boolean;
  /** Signed in before and never signed out: without a connection the session cannot be renewed, and the player keeps his offline data. */
  remembered: boolean;
  /** What the server said about this phone; null while it is not known. */
  device: 'ok' | 'full' | null;
  path: string;
}

/** `wait`: nothing is shown yet. `welcome`: go to the first screen. `device_full`: two other accounts have this phone. */
export type Gate = 'open' | 'wait' | 'welcome' | 'device_full';

export function gateOf(g: GateInput): Gate {
  if (!ACCOUNT_REQUIRED || !g.available) return 'open';
  if (g.signedIn) return g.device === 'full' ? 'device_full' : 'open';
  if (OPEN.test(g.path)) return 'open';
  if (!g.ready) return 'wait';
  return g.remembered ? 'open' : 'welcome';
}
