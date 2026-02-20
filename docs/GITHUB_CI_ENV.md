# Setting production env in GitHub CI/CD

Use **Secrets** and **Variables** so workflows can use production values (Supabase URL, anon key, etc.) without storing them in the repo.

---

## 1. Add repository secrets

1. Open your repo on GitHub → **Settings** → **Secrets and variables** → **Actions**.
2. Under **Repository secrets**, click **New repository secret**.
3. Add each production value as a secret (names and values are hidden in logs):

| Name | Value | Notes |
|------|--------|--------|
| `VITE_SUPABASE_URL` | `https://YOUR_PROJECT_REF.supabase.co` | Production Supabase API URL |
| `VITE_SUPABASE_ANON_KEY` | Your production anon (public) key | From Supabase Dashboard → Settings → API |
| `VITE_AI_FUNCTION_URL` | `https://YOUR_PROJECT_REF.supabase.co/functions/v1/ai-generate-deck` | Production Edge Function URL |

Use these **exact** names if you want to pass them straight into the build; otherwise use any names and map them in the workflow.

---

## 2. Use secrets in the workflow

Reference secrets with `${{ secrets.SECRET_NAME }}`. They are not available in the log output.

**Example: pass production env into a job**

```yaml
jobs:
  build-production:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: pnpm/action-setup@v4
        with:
          version: 9
      - uses: actions/setup-node@v4
        with:
          node-version: "20"
          cache: "pnpm"
      - run: pnpm install --frozen-lockfile
      - name: Build with production env
        env:
          VITE_SUPABASE_URL: ${{ secrets.VITE_SUPABASE_URL }}
          VITE_SUPABASE_ANON_KEY: ${{ secrets.VITE_SUPABASE_ANON_KEY }}
          VITE_AI_FUNCTION_URL: ${{ secrets.VITE_AI_FUNCTION_URL }}
        run: pnpm build
```

**Example: write to `GITHUB_ENV` so later steps (and the built app) see them**

```yaml
- name: Set production env
  run: |
    echo "VITE_SUPABASE_URL=${{ secrets.VITE_SUPABASE_URL }}" >> $GITHUB_ENV
    echo "VITE_SUPABASE_ANON_KEY=${{ secrets.VITE_SUPABASE_ANON_KEY }}" >> $GITHUB_ENV
    echo "VITE_AI_FUNCTION_URL=${{ secrets.VITE_AI_FUNCTION_URL }}" >> $GITHUB_ENV
```

---

## 3. (Optional) Use Variables for non-sensitive values

Under **Secrets and variables** → **Actions** → **Variables**, add **Repository variables** for non-secret config (e.g. feature flags, public URLs). Use them as `${{ vars.VARIABLE_NAME }}`.

---

## 4. (Optional) Use Environments for production

1. **Settings** → **Environments** → **New environment** (e.g. `production`).
2. Under that environment you can add **Environment secrets** and **Environment variables**.
3. In the workflow, set `environment: production` on the job that should use them:

```yaml
jobs:
  deploy:
    runs-on: ubuntu-latest
    environment: production
    steps:
      - run: echo "Uses production env secrets"
```

Environment secrets override repo secrets when both exist. You can also add protection rules (required reviewers, wait timer) for that environment.

---

## 5. When to use production in this repo

- **Current CI** (`.github/workflows/ci.yml`): E2E uses **local** Supabase (`supabase start`). No production secrets needed.
- **Deploy or production E2E**: Add a job (or separate workflow) that sets the three `VITE_*` values from secrets and then runs build and/or E2E against the production backend. Use the patterns above for that job only.

Never commit `.env` or real keys; only reference them via `secrets.*` (and optionally `vars.*` and environment secrets).
