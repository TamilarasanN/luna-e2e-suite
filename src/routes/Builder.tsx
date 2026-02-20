import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { supabase } from "../lib/supabase";
import { useNavigate } from "react-router-dom";
import { BuilderPromptInput } from "../lib/schema";

type BuilderForm = z.infer<typeof BuilderPromptInput>;

export default function Builder() {
  const nav = useNavigate();
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<BuilderForm>({
    resolver: zodResolver(BuilderPromptInput),
    defaultValues: { prompt: "Quarterly Report" },
  });

  async function logout() {
    await supabase.auth.signOut();
    nav("/login");
  }

  async function generate(data: BuilderForm) {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.access_token) throw new Error("Not logged in");

    const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;
    const res = await fetch(import.meta.env.VITE_AI_FUNCTION_URL, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        Authorization: `Bearer ${session.access_token}`,
        ...(anonKey && { apikey: anonKey }),
      },
      body: JSON.stringify({ prompt: data.prompt }),
    });
    if (!res.ok) throw new Error(`AI request failed: ${res.status}`);
    const result = await res.json();

    const { data: user } = await supabase.auth.getUser();
    if (!user.user) throw new Error("Not logged in");

    const { data: deck, error: deckErr } = await supabase
      .from("decks")
      .insert({ owner_id: user.user.id, title: result.title })
      .select("*")
      .single();

    if (deckErr) throw deckErr;

    const slides = (result.slides ?? []).map((s: { title: string; content: string }) => ({
      deck_id: deck.id,
      title: s.title,
      content: s.content,
    }));

    const { error: slideErr } = await supabase.from("slides").insert(slides);
    if (slideErr) throw slideErr;

    nav(`/deck/${deck.id}`);
  }

  return (
    <div className="screen">
      <div className="screen__inner">
        <div className="screen__header">
          <h1 className="screen__title">Deck Builder</h1>
          <button type="button" className="btn btn--ghost" data-testid="logout" onClick={logout}>
            Log out
          </button>
        </div>

        <form className="card" onSubmit={handleSubmit(generate)}>
          <label className="label" htmlFor="prompt">What should your deck be about?</label>
          <input
            id="prompt"
            className="input"
            data-testid="prompt"
            type="text"
            placeholder="e.g. Quarterly Report, Product Launch"
            style={{ marginTop: 8, marginBottom: 20 }}
            {...register("prompt")}
          />
          {errors.prompt && <p className="error-message" role="alert">{errors.prompt.message}</p>}
          <button
            type="submit"
            className="btn btn--primary"
            data-testid="generate"
            disabled={isSubmitting}
          >
            {isSubmitting ? (
              <>
                <span className="loading-spinner" aria-hidden />
                Generating…
              </>
            ) : (
              "Generate Deck"
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
