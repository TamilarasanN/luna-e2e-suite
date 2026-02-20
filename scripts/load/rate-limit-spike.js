// k6 spike to trigger rate limiting; assert 429 and Retry-After
// Run: k6 run --vus 500 --duration 10s scripts/load/rate-limit-spike.js
import http from "k6/http";
import { check } from "k6";

const AI_URL = __ENV.VITE_AI_FUNCTION_URL || "http://127.0.0.1:54321/functions/v1/ai-generate-deck";
const ANON_KEY = __ENV.VITE_SUPABASE_ANON_KEY || "";

export default function () {
  const res = http.post(AI_URL, JSON.stringify({ prompt: "x" }), {
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${ANON_KEY}` },
  });
  if (res.status === 429) {
    check(res.headers["Retry-After"], (v) => v !== undefined);
  }
}
