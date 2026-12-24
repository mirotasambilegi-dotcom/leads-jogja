export async function onRequest(context) {
  const { request, env } = context;
  const targetUrl = env.SHEET_URL;
  const key = env.SHEET_KEY;

  if (!targetUrl || !key) {
    return new Response(JSON.stringify({ error: "SHEET_URL / SHEET_KEY belum diisi" }), {
      status: 500,
      headers: { "Content-Type": "application/json" }
    });
  }

  const url = new URL(targetUrl);
  url.searchParams.set("key", key);

  const init = {
    method: request.method,
    headers: {
      "Content-Type": request.headers.get("Content-Type") || "text/plain;charset=utf-8"
    }
  };

  if (request.method !== "GET" && request.method !== "HEAD") {
    init.body = await request.text();
  }

  const response = await fetch(url.toString(), init);
  const text = await response.text();

  return new Response(text, {
    status: response.status,
    headers: {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": "*"
    }
  });
}
