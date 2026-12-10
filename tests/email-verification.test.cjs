const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
const initial = () => ({ uid: 'one', email: 'one@example.test', name: 'One', idToken: 'old', refreshToken: 'refresh', expiresAt: 0 });
function load(fetch) {
  const stored = new Map([['urologics-testing-zone-auth', JSON.stringify(initial())]]);
  const session = new Map();
  const storage = map => ({ getItem: key => map.get(key), setItem: (key, value) => map.set(key, value), removeItem: key => map.delete(key) });
  const exports = {};
  const code = ts.transpileModule(fs.readFileSync('lib/urologics-auth.ts', 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText;
  vm.runInNewContext(code, { exports, require: () => ({ appPath: path => path }), fetch, URLSearchParams,
    process: { env: { NEXT_PUBLIC_FIREBASE_API_KEY: 'test-key' } },
    window: { localStorage: storage(stored), sessionStorage: storage(session) },
  });
  return { auth: exports, stored, session };
}
const refreshed = () => Response.json({ user_id: 'one', id_token: 'new-token', refresh_token: 'new-refresh', expires_in: '3600' });
const sent = () => Response.json({ email: 'one@example.test' });

test('sends VERIFY_EMAIL with refreshed token, not an arbitrary email, and preserves pending verification', async () => {
  const calls = [];
  const { auth } = load(async (url, options) => { calls.push({ url, options }); return url.includes('securetoken') ? refreshed() : sent(); });
  assert.equal((await auth.sendVerificationEmail('one')).sent, true);
  assert.equal(calls.length, 2);
  assert.deepEqual(JSON.parse(calls[1].options.body), { requestType: 'VERIFY_EMAIL', idToken: 'new-token' });
  assert.ok(calls[1].url.includes('accounts:sendOobCode'));
  assert.equal(auth.getStoredAuth().refreshToken, 'new-refresh');
  assert.equal(auth.getStoredAuth().expiresAt, 0);
});
test('duplicate clicks share one request and successful sends enforce a per-user cooldown', async () => {
  let sends = 0;
  const { auth } = load(async url => { if (url.includes('securetoken')) return refreshed(); sends++; return sent(); });
  const first = auth.sendVerificationEmail('one');
  assert.equal(auth.sendVerificationEmail('one'), first);
  await first;
  const again = await auth.sendVerificationEmail('one');
  assert.equal(again.sent, false);
  assert.ok(again.retryAfter > 0 && again.retryAfter <= 60);
  assert.equal(sends, 1);
  assert.equal(auth.verificationResendSeconds('another-user'), 0);
});
test('quota errors are actionable and do not claim delivery or start a success cooldown', async () => {
  const { auth } = load(async url => url.includes('securetoken') ? refreshed() : Response.json({ error: { message: 'TOO_MANY_ATTEMPTS_TRY_LATER' } }, { status: 400 }));
  await assert.rejects(auth.sendVerificationEmail('one'), /Too many email requests/);
  assert.equal(auth.verificationResendSeconds('one'), 0);
});
test('invalid refresh sessions never send mail', async () => {
  let calls = 0;
  const { auth } = load(async () => { calls++; return Response.json({ error: { message: 'INVALID_REFRESH_TOKEN' } }, { status: 400 }); });
  await assert.rejects(auth.sendVerificationEmail('one'), /session has expired/);
  assert.equal(calls, 1);
});
test('logout during refresh prevents sending and credential resurrection', async () => {
  let complete;
  let calls = 0;
  const { auth } = load(() => { calls++; return new Promise(resolve => { complete = resolve; }); });
  const pending = auth.sendVerificationEmail('one');
  auth.clearStoredAuth();
  complete(refreshed());
  await assert.rejects(pending, /account changed/);
  assert.equal(calls, 1);
  assert.equal(auth.getStoredAuth(), null);
});
test('wrong account and malformed Firebase success cannot claim delivery', async () => {
  const { auth } = load(async url => url.includes('securetoken') ? refreshed() : Response.json({}));
  await assert.rejects(auth.sendVerificationEmail('two'), /account changed/);
  await assert.rejects(auth.sendVerificationEmail('one'), /couldn't send/);
  assert.equal(auth.verificationResendSeconds('one'), 0);
});
test('network errors do not expose response details and allow retry', async () => {
  let fail = true;
  const { auth } = load(async url => {
    if (url.includes('securetoken')) return refreshed();
    if (fail) throw new Error('private transport details');
    return sent();
  });
  await assert.rejects(auth.sendVerificationEmail('one'), /Check your connection/);
  fail = false;
  assert.equal((await auth.sendVerificationEmail('one')).sent, true);
});
