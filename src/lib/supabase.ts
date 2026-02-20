import { createClient, SupabaseClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
const placeholder = "YOUR_ANON_KEY_FROM_SUPABASE_START";

if (!url || !anonKey || anonKey === placeholder) {
  throw new Error(
    "Supabase env required: set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env.local. Run `pnpm supabase:start` and copy the anon key from the Supabase dashboard."
  );
}

export const supabase: SupabaseClient = createClient(url, anonKey, {
  global: {
    fetch: ((input: RequestInfo | URL, init?: RequestInit) =>
      globalThis.fetch(input, init)) as typeof fetch,
  },
});
