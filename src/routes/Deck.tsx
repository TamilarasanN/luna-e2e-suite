import { useEffect, useRef, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "../lib/supabase";
import { sanitizeHtml } from "../lib/sanitize";
import { useRenameSlide } from "../hooks/useRenameSlide";
import jsPDF from "jspdf";
import PptxGenJS from "pptxgenjs";

type Deck = { id: string; title: string };
type Slide = { id: string; deck_id: string; title: string; content: string; created_at?: string };

function htmlToPlainText(html: string): string {
  return html
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/p>/gi, "\n")
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export default function DeckPage() {
  const { id: deckId = "" } = useParams();
  const nav = useNavigate();

  const deckQ = useQuery({
    queryKey: ["deck", deckId],
    queryFn: async () => {
      const { data, error } = await supabase.from("decks").select("*").eq("id", deckId).single();
      if (error) throw error;
      return data as Deck;
    },
  });

  const slidesQ = useQuery({
    queryKey: ["slides", deckId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("slides")
        .select("*")
        .eq("deck_id", deckId)
        .order("created_at", { ascending: false })
        .order("id", { ascending: false });
      if (error) throw error;
      return (data ?? []) as Slide[];
    },
  });

  const rename = useRenameSlide(deckId);
  const [editingSlideId, setEditingSlideId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState("");
  const realtimeChannelRef = useRef<ReturnType<typeof supabase.channel> | null>(null);

  // Realtime: postgres_changes (when enabled) + broadcast fallback so other clients see slide updates within 2s
  useEffect(() => {
    if (!deckId) return;
    delete document.body.dataset.realtimeReady;
    const channel = supabase
      .channel(`slides-${deckId}`)
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "slides", filter: `deck_id=eq.${deckId}` },
        () => {
          slidesQ.refetch(); // keep TanStack cache coherent
        }
      )
      .on("broadcast", { event: "slide_updated" }, () => {
        slidesQ.refetch(); // fallback when postgres_changes is unavailable (e.g. some local setups)
      })
      .subscribe((status) => {
        if (status === "SUBSCRIBED") {
          realtimeChannelRef.current = channel;
          document.body.dataset.realtimeReady = "true";
        }
      });

    return () => {
      realtimeChannelRef.current = null;
      delete document.body.dataset.realtimeReady;
      supabase.removeChannel(channel);
    };
  }, [deckId, slidesQ]);

  const rawSlides = slidesQ.data ?? [];
  const slides = [...rawSlides].sort((a, b) => {
    const t1 = a.created_at ? new Date(a.created_at).getTime() : 0;
    const t2 = b.created_at ? new Date(b.created_at).getTime() : 0;
    if (t1 !== t2) return t1 - t2;
    return a.id.localeCompare(b.id);
  });
  const deckTitle = deckQ.data?.title ?? "";

  async function exportPdf() {
    const doc = new jsPDF();
    let y = 10;
    doc.setFontSize(16);
    doc.text(deckTitle, 10, y);
    y += 12;
    doc.setFontSize(11);
    slides.forEach((s, idx) => {
      doc.text(`${idx + 1}. ${s.title}`, 10, y);
      y += 7;
      const contentText = htmlToPlainText(s.content);
      if (contentText) {
        const lines = doc.splitTextToSize(contentText, 180);
        doc.text(lines, 10, y);
        y += lines.length * 5 + 8;
      } else {
        y += 4;
      }
    });
    doc.save("deck.pdf");
  }

  async function exportPptx() {
    const pptx = new PptxGenJS();
    pptx.layout = "LAYOUT_WIDE";
    for (let i = 0; i < slides.length; i++) {
      const s = slides[i];
      const slide = pptx.addSlide();
      slide.addText(s.title, { x: 0.5, y: 0.5, w: 9, h: 0.75, fontSize: 24 });
      const contentText = htmlToPlainText(s.content);
      if (contentText) {
        slide.addText(contentText, { x: 0.5, y: 1.5, w: 9, h: 5, fontSize: 14 });
      }
    }
    await pptx.writeFile({ fileName: "deck.pptx" });
  }

  if (deckQ.isLoading || slidesQ.isLoading) {
    return (
      <div className="screen">
        <div className="screen__inner">
          <div className="card" style={{ textAlign: "center", padding: 48 }}>
            <span className="loading-spinner" style={{ width: 32, height: 32, marginBottom: 16 }} />
            <p style={{ opacity: 0.8 }}>Loading deck…</p>
          </div>
        </div>
      </div>
    );
  }

  if (deckQ.error || !deckQ.data) {
    return (
      <div className="screen">
        <div className="screen__inner">
          <div className="card">
            <p className="error-message">Could not load this deck.</p>
            <button type="button" className="btn btn--secondary" onClick={() => nav("/builder")}>
              Back to Builder
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="screen">
      <div className="screen__inner">
        <div className="screen__header">
          <h1 className="screen__title" data-testid="deck-title">{deckTitle}</h1>
          <div className="actions">
            <button type="button" className="btn btn--ghost" onClick={() => nav("/builder")}>
              ← Builder
            </button>
            <button type="button" className="btn btn--secondary" data-testid="export-pdf" onClick={exportPdf}>
              Export PDF
            </button>
            <button type="button" className="btn btn--primary" data-testid="export-pptx" onClick={exportPptx}>
              Export PPTX
            </button>
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          {slides.map((s) => (
            <div key={s.id} className="card">
              <input
                className="input"
                data-testid={`slide-title-${s.id}`}
                value={editingSlideId === s.id ? editingTitle : s.title}
                onChange={(e) => {
                  if (editingSlideId === s.id) setEditingTitle(e.target.value);
                }}
                onFocus={() => {
                  setEditingSlideId(s.id);
                  setEditingTitle(s.title);
                }}
                onBlur={() => {
                  const title = editingSlideId === s.id ? editingTitle : s.title;
                  rename.mutate(
                    { slideId: s.id, title },
                    {
                      onSuccess: () => {
                        // Broadcast so other clients refetch within 2s (works even when postgres_changes is unavailable)
                        realtimeChannelRef.current?.send({
                          type: "broadcast",
                          event: "slide_updated",
                          payload: {},
                        });
                      },
                    }
                  );
                  setEditingSlideId(null);
                }}
                style={{ marginBottom: 12, fontWeight: 600 }}
              />
              <div
                data-testid={`slide-content-${s.id}`}
                className="slide-content"
                dangerouslySetInnerHTML={{ __html: sanitizeHtml(s.content) }}
              />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
