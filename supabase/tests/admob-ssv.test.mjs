// Signs AdMob-style callbacks with our own key and checks the verifier. Run: npm run test:db
import { generateKeyPairSync, sign } from 'node:crypto';

import { verifyCallback } from '../functions/admob-ssv/verify.ts';

const check = (name, cond) => { console.log(`${cond ? 'PASS' : 'FAIL'} ssv: ${name}`); if (!cond) process.exitCode = 1; };
const pair = () => generateKeyPairSync('ec', { namedCurve: 'P-256' });
const ours = pair();
const keys = [{ keyId: 7, base64: ours.publicKey.export({ type: 'spki', format: 'der' }).toString('base64') }];
const now = 1_800_000_000_000;
const body = (extra = {}) => new URLSearchParams({ ad_network: '5450213213286189855', ad_unit: '123', custom_data: 'c', reward_amount: '1', reward_item: 'Reward', timestamp: String(now - 1000), transaction_id: 'abc123', user_id: 'u', ...extra }).toString();
const signed = (q, { key = ours.privateKey, id = 7, text = q } = {}) => `${q}&signature=${sign('sha256', Buffer.from(text), key).toString('base64url')}&key_id=${id}`;

// ECDSA signatures vary in length, so repeat.
let good = 0;
for (let i = 0; i < 60; i++) if ((await verifyCallback(signed(body({ transaction_id: `tx${i}` })), keys, now)).ok) good++;
check('valid callbacks pass', good === 60);
const v = await verifyCallback(signed(body()), keys, now);
check('fields are read', v.ok && v.callback.userId === 'u' && v.callback.cosmeticId === 'c' && v.callback.transactionId === 'abc123' && v.callback.adUnit === '123');
const spaced = body({ reward_item: 'Gold frame' }).replaceAll('+', '%20');
check('signature over the decoded text passes', (await verifyCallback(signed(spaced, { text: decodeURIComponent(spaced) }), keys, now)).ok);
const reason = async (q) => (await verifyCallback(q, keys, now)).reason;
check('a changed player is refused', (await reason(signed(body()).replace('user_id=u', 'user_id=x'))) === 'bad_signature');
check('another key is refused', (await reason(signed(body(), { key: pair().privateKey }))) === 'bad_signature');
check('an unknown key id is refused', (await reason(signed(body(), { id: 8 }))) === 'unknown_key');
check('old callbacks are refused', (await reason(signed(body({ timestamp: String(now - 25 * 3600 * 1000) })))) === 'too_old');
check('no signature is refused', (await reason(body())) === 'malformed');
check('a junk signature is refused', (await reason(`${body()}&signature=AAAA&key_id=7`)) === 'bad_signature');
const appended = await verifyCallback(`${signed(body())}&user_id=x`, keys, now);
check('parameters after the signature are ignored', appended.ok && appended.callback.userId === 'u');
