// Repo path: worker/3c-quiz-worker.js
// RECORD COPY of the Worker "3c-quiz". 23.12.2026: size limit (256 KB, answer 413) added to the PUT route; before that it was checked identical to the Cloudflare version.
// The Worker is deployed by Dashboard paste, not by Wrangler: after any change here, paste the file into the Worker in the Cloudflare Dashboard (Edit code) and deploy.
/**
 * 3C Quiz R2 Worker
 * Bucket: 3c-library-files
 * Folder: Quizzes/
 *
 * Routes:
 *   GET  /quiz/{slug}   → read  Quizzes/{slug}.json from R2   (public, open)
 *   PUT  /quiz/{slug}   → write Quizzes/{slug}.json to R2     (owner login required, max 256 KB, else 413)
 *
 * Wrangler binding (wrangler.toml):
 *   [[r2_buckets]]
 *   binding = "QUIZ_BUCKET"
 *   bucket_name = "3c-library-files"
 *
 * Security: PUT only works for the signed-in owner (GitHub login through
 * Supabase). The Worker asks Supabase is_owner() using the caller's own
 * login token. GET stays open so the public quiz loader keeps working.
 */

// Public Supabase project (URL and anon key are public by design)
const SUPABASE_URL = "https://cgxjqsbrditbteqhdyus.supabase.co";
const SUPABASE_ANON_KEY =
  "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImNneGpxc2JyZGl0YnRlcWhkeXVzIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTExMTY1ODEsImV4cCI6MjA2NjY5MjU4MX0.xUDy5ic-r52kmRtocdcW8Np9-lczjMZ6YKPXc03rIG4";

// Largest quiz file the owner route will save (the biggest quiz today is about 23 KB)
const MAX_BODY_BYTES = 256 * 1024;

// Only these origins may call the owner route (PUT) from a browser
const ALLOWED_ORIGINS = ["https://anica-blip.github.io"];

// Public read: any origin. Owner route: only allowed origins.
function corsHeaders(origin, ownerRoute) {
  const headers = {
    "Access-Control-Allow-Methods": "GET, PUT, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Vary": "Origin",
  };
  if (!ownerRoute) {
    headers["Access-Control-Allow-Origin"] = "*";
  } else if (origin && ALLOWED_ORIGINS.includes(origin)) {
    headers["Access-Control-Allow-Origin"] = origin;
  }
  return headers;
}

function jsonResponse(data, status = 200, cors = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json",
      ...cors,
    },
  });
}

// Returns null when the caller is the owner, otherwise a ready error Response
async function requireOwner(request, cors) {
  const auth = request.headers.get("Authorization") || "";
  const m = auth.match(/^Bearer\s+(.+)$/i);
  if (!m) return jsonResponse({ error: "Sign in required" }, 401, cors);

  let res;
  try {
    res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/is_owner`, {
      method: "POST",
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${m[1]}`,
        "Content-Type": "application/json",
      },
      body: "{}",
    });
  } catch {
    return jsonResponse({ error: "Could not verify login" }, 503, cors);
  }

  if (res.status === 401) return jsonResponse({ error: "Sign in required" }, 401, cors);
  if (!res.ok) return jsonResponse({ error: "Could not verify login" }, 503, cors);

  let isOwner = false;
  try {
    isOwner = (await res.json()) === true;
  } catch {
    isOwner = false;
  }
  if (!isOwner) return jsonResponse({ error: "Not allowed" }, 403, cors);
  return null;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const method = request.method.toUpperCase();
    const origin = request.headers.get("Origin");

    // Handle CORS preflight (owner rules apply when the browser asks about PUT)
    if (method === "OPTIONS") {
      const asked = (request.headers.get("Access-Control-Request-Method") || "").toUpperCase();
      return new Response(null, { status: 204, headers: corsHeaders(origin, asked === "PUT") });
    }

    // Expect path: /quiz/{slug}
    const match = url.pathname.match(/^\/quiz\/([a-zA-Z0-9._-]+)$/);
    if (!match) {
      return jsonResponse({ error: "Invalid path. Use /quiz/{slug}" }, 404, corsHeaders(origin, false));
    }

    const slug = match[1];
    const r2Key = `Quizzes/${slug}.json`;

    // ── GET: read quiz JSON from R2 (public) ─────────────────────────────────
    if (method === "GET") {
      const object = await env.QUIZ_BUCKET.get(r2Key);

      if (!object) {
        return jsonResponse({ error: `Quiz not found: ${slug}` }, 404, corsHeaders(origin, false));
      }

      const text = await object.text();
      return new Response(text, {
        status: 200,
        headers: {
          "Content-Type": "application/json",
          "Cache-Control": "no-cache",
          ...corsHeaders(origin, false),
        },
      });
    }

    // ── PUT: write quiz JSON to R2 (owner only) ──────────────────────────────
    if (method === "PUT") {
      const cors = corsHeaders(origin, true);

      const denied = await requireOwner(request, cors);
      if (denied) return denied;

      const declared = Number(request.headers.get("Content-Length") || 0);
      if (declared > MAX_BODY_BYTES) {
        return jsonResponse({ error: "Quiz file is too large" }, 413, cors);
      }

      let body;
      try {
        body = await request.text();
        if (new TextEncoder().encode(body).length > MAX_BODY_BYTES) {
          return jsonResponse({ error: "Quiz file is too large" }, 413, cors);
        }
        JSON.parse(body); // validate it's real JSON before saving
      } catch {
        return jsonResponse({ error: "Request body must be valid JSON" }, 400, cors);
      }

      await env.QUIZ_BUCKET.put(r2Key, body, {
        httpMetadata: { contentType: "application/json" },
      });

      return jsonResponse(
        {
          ok: true,
          slug,
          r2_key: r2Key,
          message: `Saved to ${r2Key}`,
        },
        200,
        cors
      );
    }

    return jsonResponse({ error: "Method not allowed" }, 405, corsHeaders(origin, false));
  },
};
