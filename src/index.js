const JSON_HEADERS = {
  "content-type": "application/json; charset=utf-8",
  "cache-control": "no-store",
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, POST, OPTIONS",
  "access-control-allow-headers": "Content-Type",
};

function json(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: JSON_HEADERS });
}

function isPrivateIPv4(host) {
  const parts = host.split(".");
  if (parts.length !== 4 || !parts.every(p => /^\d{1,3}$/.test(p) && Number(p) <= 255)) return false;
  const [a, b] = parts.map(Number);
  return a === 0 || a === 10 || a === 127 ||
    (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) ||
    (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127) ||
    a >= 224;
}

function validateTarget(input) {
  if (typeof input !== "string" || !input.trim() || input.length > 2048) {
    throw new Error("Enter a valid website URL (maximum 2,048 characters).");
  }

  let url;
  try {
    const value = input.trim();
    url = new URL(/^https?:\/\//i.test(value) ? value : \`https://\${value}\`);
  } catch {
    throw new Error("That URL doesn't look valid. Try example.com.");
  }

  if (!["http:", "https:"].includes(url.protocol)) {
    throw new Error("Only HTTP and HTTPS websites are supported.");
  }
  if (url.username || url.password) {
    throw new Error("URLs containing login credentials are not allowed.");
  }

  const host = url.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (
    host === "localhost" || host.endsWith(".localhost") ||
    host.endsWith(".local") || host.endsWith(".internal") ||
    host.includes(":") || isPrivateIPv4(host)
  ) {
    throw new Error("Private or local network addresses cannot be checked.");
  }

  url.hash = "";
  return url;
}

async function checkWebsite(input) {
  const url = validateTarget(input);
  const started = Date.now();
  let method = "HEAD";

  try {
    let response = await fetch(url.toString(), {
      method,
      redirect: "manual",
      signal: AbortSignal.timeout(8000),
      headers: { "user-agent": "LinkCheck-Lite/1.0" },
    });

    if (response.status === 405 || response.status === 501) {
      try { await response.body?.cancel(); } catch {}
      method = "GET";
      response = await fetch(url.toString(), {
        method,
        redirect: "manual",
        signal: AbortSignal.timeout(8000),
        headers: { "user-agent": "LinkCheck-Lite/1.0" },
      });
    }

    try { await response.body?.cancel(); } catch {}
    return {
      url: url.toString(),
      online: response.status >= 200 && response.status < 400,
      status: response.status,
      statusText: response.statusText || "HTTP response",
      responseTimeMs: Date.now() - started,
      checkedAt: new Date().toISOString(),
      method,
    };
  } catch (error) {
    const timedOut = error?.name === "TimeoutError" || /timeout/i.test(error?.message || "");
    return {
      url: url.toString(),
      online: false,
      status: null,
      statusText: timedOut ? "Request timed out" : "Could not connect",
      responseTimeMs: Date.now() - started,
      checkedAt: new Date().toISOString(),
      method,
    };
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/api/health") {
      if (request.method !== "GET") return json({ error: "Use GET for this endpoint." }, 405);
      return json({ ok: true, service: "LinkCheck Lite", version: "1.0.0" });
    }

    if (url.pathname === "/api/check") {
      if (request.method === "OPTIONS") {
        return new Response(null, { status: 204, headers: JSON_HEADERS });
      }
      if (request.method !== "POST") {
        return json({ error: "Use POST for this endpoint." }, 405);
      }

      let body;
      try {
        body = await request.json();
      } catch {
        return json({ error: "Send a JSON body containing a url field." }, 400);
      }

      try {
        return json(await checkWebsite(body?.url));
      } catch (error) {
        return json({ error: error?.message || "Unable to check that URL." }, 400);
      }
    }

    return env.ASSETS.fetch(request);
  },
};
