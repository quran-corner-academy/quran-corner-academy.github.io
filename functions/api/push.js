// Cloudflare Pages Function — إرسال Web Push
// POST /api/push  { title, body, tag, items:[{endpoint,p256dh,auth}] }
const KEY = 'qc9F2x7AaP4mZ1';
const SUBJECT = 'mailto:am0964555@gmail.com';
const VAPID_PUB = 'BHnl1Qj_AMn7eCWdtjeHja6wqf1XXbK1z3Qk-8VPkkCTL8lF-gpXXzYeSwc2mjmXLBPy3mmpsmKbei2WNq5l7uI';
const VAPID_PRIV_JWK = {
  kty: 'EC', crv: 'P-256',
  x: 'eeXVCP8Ayft4JZ22N4eNrrCp_VddsrXPdCT7xU-SQJM',
  y: 'L8lF-gpXXzYeSwc2mjmXLBPy3mmpsmKbei2WNq5l7uI',
  d: 'aETr-SwowmJrpbfllfmvL2Nkh5TR6tPOn85fCHjHoDc'
};

const enc = new TextEncoder();
const b64u = b => {
  let s = '';
  const u = new Uint8Array(b);
  for (let i = 0; i < u.length; i++) s += String.fromCharCode(u[i]);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const unb64u = s => {
  const p = '='.repeat((4 - s.length % 4) % 4);
  const b = atob((s + p).replace(/-/g, '+').replace(/_/g, '/'));
  const out = new Uint8Array(b.length);
  for (let i = 0; i < b.length; i++) out[i] = b.charCodeAt(i);
  return out;
};
const cat = (...arrs) => {
  const len = arrs.reduce((a, x) => a + x.length, 0);
  const out = new Uint8Array(len);
  let o = 0;
  for (const a of arrs) { out.set(a, o); o += a.length; }
  return out;
};

async function hkdf(salt, ikm, info, len) {
  const k = await crypto.subtle.importKey('raw', ikm, 'HKDF', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({name: 'HKDF', hash: 'SHA-256', salt, info}, k, len * 8);
  return new Uint8Array(bits);
}

async function vapidHeader(endpoint) {
  const u = new URL(endpoint);
  const header = b64u(enc.encode(JSON.stringify({typ: 'JWT', alg: 'ES256'})));
  const payload = b64u(enc.encode(JSON.stringify({
    aud: u.origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: SUBJECT
  })));
  const unsigned = header + '.' + payload;
  const key = await crypto.subtle.importKey('jwk', VAPID_PRIV_JWK, {name: 'ECDSA', namedCurve: 'P-256'}, false, ['sign']);
  const sig = await crypto.subtle.sign({name: 'ECDSA', hash: 'SHA-256'}, key, enc.encode(unsigned));
  return 'vapid t=' + unsigned + '.' + b64u(sig) + ', k=' + VAPID_PUB;
}

// RFC 8291 — aes128gcm
async function encryptPayload(text, p256dhB64, authB64) {
  const uaPub = unb64u(p256dhB64);
  const authSecret = unb64u(authB64);
  const as = await crypto.subtle.generateKey({name: 'ECDH', namedCurve: 'P-256'}, true, ['deriveBits']);
  const asPub = new Uint8Array(await crypto.subtle.exportKey('raw', as.publicKey));
  const uaKey = await crypto.subtle.importKey('raw', uaPub, {name: 'ECDH', namedCurve: 'P-256'}, false, []);
  const shared = new Uint8Array(await crypto.subtle.deriveBits({name: 'ECDH', public: uaKey}, as.privateKey, 256));
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const info = cat(enc.encode('WebPush: info\0'), uaPub, asPub);
  const ikm = await hkdf(authSecret, shared, info, 32);
  const cek = await hkdf(salt, ikm, enc.encode('Content-Encoding: aes128gcm\0'), 16);
  const nonce = await hkdf(salt, ikm, enc.encode('Content-Encoding: nonce\0'), 12);
  const plain = cat(enc.encode(text), new Uint8Array([2]));
  const cekKey = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const ct = new Uint8Array(await crypto.subtle.encrypt({name: 'AES-GCM', iv: nonce}, cekKey, plain));
  const rs = new Uint8Array([0, 0, 16, 0]); // 4096
  return cat(salt, rs, new Uint8Array([asPub.length]), asPub, ct);
}

async function sendOne(item, payloadText) {
  try {
    const body = await encryptPayload(payloadText, item.p256dh, item.auth);
    const auth = await vapidHeader(item.endpoint);
    const res = await fetch(item.endpoint, {
      method: 'POST',
      headers: {
        'Authorization': auth,
        'Content-Encoding': 'aes128gcm',
        'Content-Type': 'application/octet-stream',
        'TTL': '86400',
        'Urgency': 'high'
      },
      body
    });
    return {status: res.status, gone: res.status === 404 || res.status === 410};
  } catch (e) {
    return {status: 0, error: String(e && e.message || e)};
  }
}

export async function onRequestGet() {
  return new Response(JSON.stringify({ok: true, service: 'qc-push'}), {
    headers: {'Content-Type': 'application/json'}
  });
}

export async function onRequestPost({request}) {
  if (request.headers.get('x-qc-key') !== KEY) {
    return new Response(JSON.stringify({ok: false, error: 'forbidden'}), {status: 403, headers: {'Content-Type': 'application/json'}});
  }
  let data;
  try { data = await request.json(); } catch (e) {
    return new Response(JSON.stringify({ok: false, error: 'bad json'}), {status: 400, headers: {'Content-Type': 'application/json'}});
  }
  const items = Array.isArray(data.items) ? data.items.filter(i => i && i.endpoint && i.p256dh && i.auth) : [];
  if (!items.length) return new Response(JSON.stringify({ok: true, sent: 0, note: 'no subs'}), {headers: {'Content-Type': 'application/json'}});

  const payloadText = JSON.stringify({
    title: data.title || 'أكاديمية ركن القرآن',
    body: data.body || 'فيه حركة جديدة',
    tag: data.tag || 'qc',
    url: data.url || '/'
  });

  const results = await Promise.all(items.map(i => sendOne(i, payloadText)));
  const sent = results.filter(r => r.status >= 200 && r.status < 300).length;
  const gone = items.filter((it, idx) => results[idx].gone).map(it => it.endpoint);
  return new Response(JSON.stringify({ok: true, sent, total: items.length, results, gone}), {
    headers: {'Content-Type': 'application/json'}
  });
}
