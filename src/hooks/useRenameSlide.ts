import { useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "../lib/supabase";

type Slide = { id: string; deck_id: string; title: string; content: string };

export function useRenameSlide(deckId: string) {
  const qc = useQueryClient();

  return useMutation({
    mutationFn: async ({ slideId, title }: { slideId: string; title: string }) => {
      // simulate rollback test: if title contains "FAIL", force error
      if (title.includes("FAIL")) throw new Error("500");

      const { error } = await supabase.from("slides").update({ title }).eq("id", slideId);
      if (error) throw error;
      return { slideId, title };
    },
    onMutate: async ({ slideId, title }) => {
      await qc.cancelQueries({ queryKey: ["slides", deckId] });
      const prev = qc.getQueryData<Slide[]>(["slides", deckId]) ?? [];
      qc.setQueryData<Slide[]>(["slides", deckId], (old = []) =>
        old.map((s) => (s.id === slideId ? { ...s, title } : s))
      );
      return { prev };
    },
    onError: (_e, _v, ctx) => {
      if (ctx?.prev) qc.setQueryData(["slides", deckId], ctx.prev);
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ["slides", deckId] }),
  });
}
