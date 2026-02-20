/// <reference path="./deno.d.ts" />
import { serve } from "https://deno.land/std/http/server.ts";

function corsHeaders(origin: string | null): Record<string, string> {
  const allow = origin ?? "*";
  return {
    "Access-Control-Allow-Origin": allow,
    "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization, apikey",
    "Access-Control-Max-Age": "86400",
  };
}

// Stub export endpoint for load testing (real export is client-side; this simulates a server export).
serve(async (req) => {
  const origin = req.headers.get("Origin") ?? null;

  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders(origin) });
  }

  if (req.method !== "POST" && req.method !== "GET") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { "content-type": "application/json", ...corsHeaders(origin) },
    });
  }
  const body = req.method === "POST" ? await req.json().catch(() => ({})) : {};
  const deckId = body.deck_id ?? body.deckId ?? new URL(req.url).searchParams.get("deck_id") ?? "";
  if (!deckId) {
    return new Response(JSON.stringify({ error: "deck_id required" }), {
      status: 400,
      headers: { "content-type": "application/json", ...corsHeaders(origin) },
    });
  }
  // Simulate work (e.g. PDF generation); return minimal JSON
  return new Response(
    JSON.stringify({
      ok: true,
      deck_id: deckId,
      format: "pdf",
      url: `/downloads/${deckId}.pdf`,
    }),
    { status: 200, headers: { "content-type": "application/json", ...corsHeaders(origin) } }
  );
});
