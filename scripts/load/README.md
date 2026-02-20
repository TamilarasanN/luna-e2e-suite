# Load tests (k6)

## Performance and rate limiting

- **Target:** 200 virtual users for 60s; p95 latency < 1500ms; < 2% 5xx errors.
- **Spike:** Exceed rate limit (450 VUs for 15s); assert 429 responses include `Retry-After`.
- **Success:** SLOs met and 429s observed during spike.

## Prerequisites

- **k6** installed (see below).
- Supabase running (`supabase start`) and Edge Functions served (`supabase functions serve`).
- Env: `VITE_SUPABASE_ANON_KEY` (and optionally `VITE_SUPABASE_URL`, `VITE_AI_FUNCTION_URL`, `EXPORT_URL`).

## Install k6

**macOS (Homebrew):**
```bash
brew install k6
```

**Or run via Docker (no install):**
```bash
docker run --rm -e VITE_SUPABASE_ANON_KEY="your_anon_key" -v "$PWD:/scripts" -w /scripts grafana/k6 run scripts/load/k6-ai-export.js
```

Other options: [k6 installation docs](https://k6.io/docs/getting-started/installation/).

## Run

```bash
# From repo root; use your anon key from .env
export VITE_SUPABASE_ANON_KEY="your_anon_key"   # or: source .env  if it exports this
k6 run scripts/load/k6-ai-export.js
# Or
pnpm run test:load
```

To tune the AI function rate limit so only the spike exceeds it (e.g. 500 req/s):

```bash
RATE_LIMIT_MAX=500 supabase functions serve
```

Then in another terminal run `k6 run scripts/load/k6-ai-export.js`.
