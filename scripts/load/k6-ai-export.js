// k6 load test: AI Edge Function + export endpoint
// Target: 200 VUs for 60s, p95 < 1500ms, < 2% 5xx. Spike to exceed rate limit; assert 429 with Retry-After.
// Run: k6 run scripts/load/k6-ai-export.js
// Env: VITE_SUPABASE_ANON_KEY, VITE_AI_FUNCTION_URL, VITE_SUPABASE_URL (for export URL)
import http from "k6/http";
import { check, sleep } from "k6";
import { Rate } from "k6/metrics";

const ANON_KEY = __ENV.VITE_SUPABASE_ANON_KEY || __ENV.SUPABASE_ANON_KEY || "";
const BASE_URL = __ENV.VITE_SUPABASE_URL || "http://127.0.0.1:54321";
const AI_URL = __ENV.VITE_AI_FUNCTION_URL || `${BASE_URL}/functions/v1/ai-generate-deck`;
const EXPORT_URL = __ENV.EXPORT_URL || `${BASE_URL}/functions/v1/export-deck`;

const serverErrorRate = new Rate("server_errors_5xx");
const rateLimitWithRetryAfter = new Rate("rate_limit_429_with_retry_after");

export const options = {
  stages: [
    { duration: "10s", target: 200 },
    { duration: "60s", target: 200 },
    { duration: "5s", target: 450 },
    { duration: "15s", target: 450 },
    { duration: "5s", target: 0 },
  ],
  thresholds: {
    "http_req_duration": ["p(95)<1500"],
    "server_errors_5xx": ["rate<0.02"],
    "rate_limit_429_with_retry_after": ["rate>0"],
  },
};

export default function () {
  const aiRes = http.post(
    AI_URL,
    JSON.stringify({ prompt: "Load test deck" }),
    {
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${ANON_KEY}`,
      },
    }
  );
  serverErrorRate.add(aiRes.status >= 500 ? 1 : 0);
  if (aiRes.status === 429) {
    const hasRetryAfter =
      aiRes.headers["Retry-After"] && String(aiRes.headers["Retry-After"]).trim() !== "";
    rateLimitWithRetryAfter.add(hasRetryAfter ? 1 : 0);
    check(aiRes, { "429 has Retry-After": (r) => hasRetryAfter });
  } else {
    rateLimitWithRetryAfter.add(0);
  }
  check(aiRes, { "AI status ok": (r) => r.status === 200 || r.status === 429 });
  sleep(0.1);

  const exportRes = http.post(
    EXPORT_URL,
    JSON.stringify({ deck_id: "00000000-0000-0000-0000-000000000001" }),
    {
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${ANON_KEY}`,
      },
    }
  );
  serverErrorRate.add(exportRes.status >= 500 ? 1 : 0);
  check(exportRes, { "Export status ok": (r) => r.status === 200 });
  sleep(0.1);
}
