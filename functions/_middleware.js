// Kunci seluruh situs (termasuk /api) dengan kata sandi + header keamanan.
const CSP = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; img-src 'self' data:; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";

export async function onRequest({ request, env, next }) {
  if (!env.APP_PASSWORD) return new Response("APP_PASSWORD belum diisi", { status: 500 });

  let pass = "";
  const auth = request.headers.get("Authorization") || "";
  if (auth.startsWith("Basic ")) {
    try {
      const s = atob(auth.slice(6));
      pass = new TextDecoder().decode(Uint8Array.from(s.slice(s.indexOf(":") + 1), c => c.charCodeAt(0)));
    } catch {}
  }
  if (pass !== env.APP_PASSWORD) {
    return new Response("Perlu kata sandi", {
      status: 401,
      headers: { "WWW-Authenticate": 'Basic realm="Lead Mirota", charset="UTF-8"' }
    });
  }

  // Tolak permintaan tulis dari situs lain
  const origin = request.headers.get("Origin");
  if (request.method !== "GET" && origin && origin !== new URL(request.url).origin) {
    return new Response("Ditolak", { status: 403 });
  }

  const res = await next();
  const out = new Response(res.body, res);
  out.headers.set("Content-Security-Policy", CSP);
  out.headers.set("X-Content-Type-Options", "nosniff");
  out.headers.set("Referrer-Policy", "no-referrer");
  out.headers.set("X-Robots-Tag", "noindex, nofollow");
  return out;
}
