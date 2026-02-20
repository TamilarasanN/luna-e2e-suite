import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import React from "react";
import { useRenameSlide } from "../src/hooks/useRenameSlide";

const mockEq = vi.hoisted(() => vi.fn());
const mockUpdate = vi.hoisted(() => vi.fn(() => ({ eq: mockEq })));
const mockFrom = vi.hoisted(() => vi.fn(() => ({ update: mockUpdate })));

vi.mock("../src/lib/supabase", () => ({
  supabase: { from: mockFrom },
}));

describe("useRenameSlide", () => {
  const deckId = "deck-1";

  beforeEach(() => {
    vi.clearAllMocks();
    mockEq.mockResolvedValue({ error: null });
  });

  const createWrapper = (qc: QueryClient) =>
    function Wrapper({ children }: { children: React.ReactNode }) {
      return React.createElement(QueryClientProvider, { client: qc }, children);
    };

  it("applies optimistic update then invalidates on success", async () => {
    const qc = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
    qc.setQueryData(["slides", deckId], [
      { id: "s1", deck_id: deckId, title: "Slide 1", content: "<p>Hi</p>" },
    ]);

    const { result } = renderHook(() => useRenameSlide(deckId), {
      wrapper: createWrapper(qc),
    });

    result.current.mutate({ slideId: "s1", title: "New Title" });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    const data = qc.getQueryData<{ title: string }[]>(["slides", deckId]);
    expect(data?.[0]?.title).toBe("New Title");
    expect(mockFrom).toHaveBeenCalledWith("slides");
    expect(mockUpdate).toHaveBeenCalledWith({ title: "New Title" });
    expect(mockEq).toHaveBeenCalledWith("id", "s1");
  });

  it("rolls back cache on error (FAIL title throws)", async () => {
    const qc = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
    qc.setQueryData(["slides", deckId], [
      { id: "s1", deck_id: deckId, title: "Slide 1", content: "<p>Hi</p>" },
    ]);

    const { result } = renderHook(() => useRenameSlide(deckId), {
      wrapper: createWrapper(qc),
    });

    result.current.mutate({ slideId: "s1", title: "FAIL" });
    await waitFor(() => expect(result.current.isError).toBe(true));

    const data = qc.getQueryData<{ title: string }[]>(["slides", deckId]);
    expect(data?.[0]?.title).toBe("Slide 1");
  });

  it("rolls back cache when Supabase returns error", async () => {
    mockEq.mockResolvedValueOnce({ error: { message: "DB error" } });
    const qc = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
    qc.setQueryData(["slides", deckId], [
      { id: "s1", deck_id: deckId, title: "Slide 1", content: "<p>Hi</p>" },
    ]);

    const { result } = renderHook(() => useRenameSlide(deckId), {
      wrapper: createWrapper(qc),
    });

    result.current.mutate({ slideId: "s1", title: "New" });
    await waitFor(() => expect(result.current.isError).toBe(true));

    const data = qc.getQueryData<{ title: string }[]>(["slides", deckId]);
    expect(data?.[0]?.title).toBe("Slide 1");
  });

  it("optimistic update works when initial cache is empty", async () => {
    const qc = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
    qc.setQueryData(["slides", deckId], [
      { id: "s1", deck_id: deckId, title: "Old", content: "" },
    ]);

    const { result } = renderHook(() => useRenameSlide(deckId), {
      wrapper: createWrapper(qc),
    });

    result.current.mutate({ slideId: "s1", title: "Updated" });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    expect(qc.getQueryData<{ title: string }[]>(["slides", deckId])?.[0]?.title).toBe("Updated");
  });

  it("updates only the matching slide when cache has multiple slides", async () => {
    const qc = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
    qc.setQueryData(["slides", deckId], [
      { id: "s1", deck_id: deckId, title: "First", content: "" },
      { id: "s2", deck_id: deckId, title: "Second", content: "" },
    ]);

    const { result } = renderHook(() => useRenameSlide(deckId), {
      wrapper: createWrapper(qc),
    });

    result.current.mutate({ slideId: "s2", title: "Second Updated" });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));

    const data = qc.getQueryData<{ id: string; title: string }[]>(["slides", deckId])!;
    expect(data[0].title).toBe("First");
    expect(data[1].title).toBe("Second Updated");
  });

  it("restores empty cache on error when cache was initially empty", async () => {
    mockEq.mockResolvedValueOnce({ error: { message: "DB error" } });
    const qc = new QueryClient({
      defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
    });
    qc.setQueryData(["slides", deckId], []);

    const { result } = renderHook(() => useRenameSlide(deckId), {
      wrapper: createWrapper(qc),
    });

    result.current.mutate({ slideId: "s1", title: "New" });
    await waitFor(() => expect(result.current.isError).toBe(true));

    expect(qc.getQueryData(["slides", deckId])).toEqual([]);
  });
});
