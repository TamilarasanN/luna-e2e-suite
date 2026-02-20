/// <reference path="./deno.d.ts" />
import { serve } from "https://deno.land/std/http/server.ts";

const RATE_LIMIT_WINDOW_MS = 1000;
const RATE_LIMIT_MAX = parseInt(Deno.env.get("RATE_LIMIT_MAX") ?? "400", 10); // per 1s window; steady < this, spike exceeds
const timestamps: number[] = [];

function corsHeaders(origin: string | null): Record<string, string> {
  const allow = origin ?? "*";
  return {
    "Access-Control-Allow-Origin": allow,
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization, apikey",
    "Access-Control-Max-Age": "86400",
  };
}

function checkRateLimit(): { ok: boolean; retryAfter: number } {
  const now = Date.now();
  const cutoff = now - RATE_LIMIT_WINDOW_MS;
  while (timestamps.length > 0 && timestamps[0] < cutoff) timestamps.shift();
  if (timestamps.length >= RATE_LIMIT_MAX) {
    return { ok: false, retryAfter: 1 };
  }
  timestamps.push(now);
  return { ok: true, retryAfter: 0 };
}

serve(async (req) => {
  const origin = req.headers.get("Origin") ?? null;

  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders(origin) });
  }

  const limit = checkRateLimit();
  if (!limit.ok) {
    return new Response(
      JSON.stringify({ error: "Too Many Requests", retry_after: limit.retryAfter }),
      {
        status: 429,
        headers: {
          "content-type": "application/json",
          "Retry-After": String(limit.retryAfter),
          ...corsHeaders(origin),
        },
      }
    );
  }

  const { prompt } = await req.json().catch(() => ({ prompt: "" }));
  const title = `Deck: ${(String(prompt || "Demo")).slice(0, 24)}`;

  const slides = [
    { title: "Slide 1", content: "<p>Hello <b>World</b></p>" },
    { title: "Slide 2", content: "<p>Summary</p>" },
  ];

  return new Response(JSON.stringify({ title, slides }), {
    headers: { "content-type": "application/json", ...corsHeaders(origin) },
  });
});
