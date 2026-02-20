/// <reference path="./deno.d.ts" />
import { serve } from "https://deno.land/std/http/server.ts";

const DANGEROUS_SVG_PATTERNS = [
  /<script\b[\s\S]*?>[\s\S]*?<\/script>/i,
  /\bon\w+\s*=\s*["'][^"']*["']/i, // event handlers like onload="..."
  /\bon\w+\s*=\s*[^\s>]+/i,
  /javascript\s*:/i,
  /data:\s*text\/html/i,
];

function isDangerousSvg(body: string): boolean {
  const trimmed = body.trim();
  if (!trimmed.includes("<svg") && !trimmed.startsWith("<?xml")) return false;
  return DANGEROUS_SVG_PATTERNS.some((re) => re.test(body));
}

serve(async (req) => {
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { "content-type": "application/json" },
    });
  }
  const contentType = req.headers.get("content-type") ?? "";
  const isSvg =
    contentType.includes("image/svg+xml") ||
    contentType.includes("application/xml") ||
    contentType.includes("text/xml");
  if (!isSvg) {
    return new Response(JSON.stringify({ error: "Unsupported media type; expected SVG" }), {
      status: 415,
      headers: { "content-type": "application/json" },
    });
  }
  let body: string;
  try {
    body = await req.text();
  } catch {
    return new Response(JSON.stringify({ error: "Invalid body" }), {
      status: 400,
      headers: { "content-type": "application/json" },
    });
  }
  if (isDangerousSvg(body)) {
    return new Response(
      JSON.stringify({ error: "SVG contains script or event handlers; upload rejected" }),
      { status: 415, headers: { "content-type": "application/json" } }
    );
  }
  return new Response(JSON.stringify({ ok: true }), {
    status: 200,
    headers: { "content-type": "application/json" },
  });
});
