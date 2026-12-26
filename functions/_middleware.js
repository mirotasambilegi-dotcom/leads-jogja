// Halaman login untuk seluruh situs (termasuk /api) + header keamanan.
const DAYS = 30;
const CSP = "default-src 'self'; script-src 'self' 'sha256-fkPkoMcQreNM92TJAHPd112vZwb/P6bWeRGkLqJ8Hqw='; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data:; connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'";

const enc = new TextEncoder();
async function sign(msg, secret) {
  const k = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  const sig = await crypto.subtle.sign("HMAC", k, enc.encode(msg));
  return [...new Uint8Array(sig)].map(b => b.toString(16).padStart(2, "0")).join("");
}

async function loggedIn(request, secret) {
  const m = (request.headers.get("Cookie") || "").match(/(?:^|;\s*)sesi=(\d+)\.([a-f0-9]{64})/);
  return !!m && Number(m[1]) > Date.now() && m[2] === await sign(m[1], secret);
}

function secure(res) {
  const out = new Response(res.body, res);
  out.headers.set("Content-Security-Policy", CSP);
  out.headers.set("X-Content-Type-Options", "nosniff");
  out.headers.set("Referrer-Policy", "same-origin");
  out.headers.set("X-Robots-Tag", "noindex, nofollow");
  return out;
}

const page = (msg = "") => new Response(`<!DOCTYPE html>
<html lang="id"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Masuk · Lead di Jogja</title>
<style>
:root{color-scheme:light dark}
body{margin:0;min-height:100dvh;display:grid;place-items:center;font:16px/1.5 system-ui,sans-serif;background:light-dark(#F8F6F2,#0F0E0C);color:light-dark(#171411,#F2EEE8)}
form{width:min(320px,calc(100% - 40px));display:flex;flex-direction:column;gap:12px}
h1{margin:0;font:600 28px Georgia,serif}
input,button{font:inherit;min-height:48px;padding:0 14px;border-radius:12px;border:1px solid #8884}
button{background:#C6381D;color:#fff;border:0;font-weight:600;cursor:pointer}
.s{display:flex;align-items:center;gap:10px;min-height:44px}
.s input{width:20px;height:20px;min-height:0;margin:0}
p{margin:0;color:#E8482A}
</style></head><body>
<form method="post" action="/login">
<h1>Lead di Jogja</h1>
<label for="p">Kata sandi</label>
<input id="p" name="password" type="password" autocomplete="current-password" required autofocus autocapitalize="none" autocorrect="off" spellcheck="false">
<label class="s"><input id="s" type="checkbox">Tampilkan kata sandi</label>
${msg ? `<p role="alert">${msg}</p>` : ""}
<button>Masuk</button>
</form><script>document.getElementById('s').onchange=function(){document.getElementById('p').type=this.checked?'text':'password'}</script></body></html>`, { status: 401, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" } });

const redirect = cookie => new Response(null, { status: 303, headers: { Location: "/", "Set-Cookie": cookie } });
const cookie = (value, age) => `sesi=${value}; Path=/; Max-Age=${age}; HttpOnly; Secure; SameSite=Lax`;

export async function onRequest({ request, env, next }) {
  const secret = env.APP_PASSWORD;
  if (!secret) return new Response("APP_PASSWORD belum diisi", { status: 500 });
  const url = new URL(request.url);

  // Tolak permintaan tulis dari situs lain
  const origin = request.headers.get("Origin");
  if (request.method !== "GET" && origin && origin !== url.origin) return new Response("Ditolak", { status: 403 });

  if (url.pathname === "/logout") return secure(redirect(cookie("", 0)));

  if (url.pathname === "/login" && request.method === "POST") {
    const form = await request.formData().catch(() => null);
    if (form && form.get("password") === secret) {
      const exp = String(Date.now() + DAYS * 864e5);
      return secure(redirect(cookie(exp + "." + await sign(exp, secret), DAYS * 86400)));
    }
    await new Promise(r => setTimeout(r, 1000)); // perlambat tebak sandi
    return secure(page("Kata sandi salah."));
  }

  if (await loggedIn(request, secret)) return secure(await next());
  return secure(page());
}
