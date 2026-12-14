import { Readable } from "node:stream";

const MAX_JSON_BYTES = 128 * 1024;
const MAX_WEBHOOK_BYTES = 64 * 1024;

function queryObject(searchParams) {
  const result = Object.create(null);
  for (const key of new Set(searchParams.keys())) {
    const values = searchParams.getAll(key);
    result[key] = values.length === 1 ? values[0] : values;
  }
  return result;
}

function jsonError(status, message) {
  return Response.json({ error: message }, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
}

// Adapts an existing Vercel (req, res) handler to Netlify's Request/Response API.
// The Cashfree webhook is passed as an untouched byte stream for signature checks.
export async function invokeVercelHandler(handler, request, { webhook = false, deployment = null } = {}) {
  const url = new URL(request.url);
  const contentLength = Number(request.headers.get("content-length"));
  const maximum = webhook ? MAX_WEBHOOK_BYTES : MAX_JSON_BYTES;
  if (Number.isFinite(contentLength) && contentLength > maximum) {
    return jsonError(413, "Request body is too large.");
  }

  const bytes = Buffer.from(await request.arrayBuffer());
  if (bytes.length > maximum) return jsonError(413, "Request body is too large.");

  let body;
  if (!webhook && bytes.length) {
    if (!request.headers.get("content-type")?.toLowerCase().includes("application/json")) {
      return jsonError(415, "Expected a JSON request body.");
    }
    try {
      body = JSON.parse(bytes.toString("utf8"));
    } catch {
      return jsonError(400, "Invalid JSON request body.");
    }
  }

  const req = Readable.from(bytes.length ? [bytes] : []);
  req.method = request.method;
  req.headers = Object.fromEntries(request.headers.entries());
  req.query = queryObject(url.searchParams);
  req.body = body;
  // Netlify supplies this metadata to the function, never through request headers.
  // A preview must never inherit the public checkout setting of the live site.
  if (deployment) req.netlifyDeployment = {
    context: deployment.context,
    published: deployment.published === true,
  };

  const headers = new Headers({ "Cache-Control": "private, no-store" });
  let statusCode = 200;
  let result;
  const res = {
    setHeader(name, value) {
      headers.set(name, String(value));
      return this;
    },
    status(code) {
      statusCode = code;
      return this;
    },
    json(payload) {
      headers.set("Content-Type", "application/json; charset=utf-8");
      result = new Response(JSON.stringify(payload), { status: statusCode, headers });
      return this;
    },
  };

  await handler(req, res);
  return result ?? jsonError(500, "The server did not return a response.");
}
