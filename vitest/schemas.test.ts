import { describe, it, expect } from "vitest";
import { LoginInput, BuilderPromptInput, DeckInput, SlideInput } from "../src/lib/schema";

const validUuid = "a0eebc99-9c0b-4ef8-bb6d-6bb9bd380a11";

describe("LoginInput", () => {
  it("accepts valid email and password", () => {
    expect(LoginInput.parse({ email: "a@b.co", password: "secret12" })).toEqual({
      email: "a@b.co",
      password: "secret12",
    });
  });

  it("rejects empty email", () => {
    expect(() => LoginInput.parse({ email: "", password: "secret12" })).toThrow();
  });

  it("rejects invalid email", () => {
    expect(() => LoginInput.parse({ email: "notanemail", password: "secret12" })).toThrow();
  });

  it("rejects short password", () => {
    expect(() => LoginInput.parse({ email: "a@b.co", password: "12345" })).toThrow();
  });

  it("accepts password with exactly 6 chars", () => {
    expect(() => LoginInput.parse({ email: "a@b.co", password: "123456" })).not.toThrow();
  });
});

describe("BuilderPromptInput", () => {
  it("accepts valid prompt", () => {
    expect(BuilderPromptInput.parse({ prompt: "Quarterly Report" })).toEqual({
      prompt: "Quarterly Report",
    });
  });

  it("rejects empty prompt", () => {
    expect(() => BuilderPromptInput.parse({ prompt: "" })).toThrow();
  });

  it("rejects prompt over 500 chars", () => {
    expect(() => BuilderPromptInput.parse({ prompt: "a".repeat(501) })).toThrow();
  });

  it("accepts prompt at max length 500", () => {
    expect(() => BuilderPromptInput.parse({ prompt: "a".repeat(500) })).not.toThrow();
  });
});

describe("DeckInput", () => {
  it("accepts valid title", () => {
    expect(() => DeckInput.parse({ title: "Hello" })).not.toThrow();
    expect(DeckInput.parse({ title: "Hello" })).toEqual({ title: "Hello" });
  });

  it("rejects empty title", () => {
    expect(() => DeckInput.parse({ title: "" })).toThrow();
  });

  it("rejects title over 120 chars", () => {
    expect(() => DeckInput.parse({ title: "a".repeat(121) })).toThrow();
  });

  it("accepts title at max length 120", () => {
    expect(() => DeckInput.parse({ title: "a".repeat(120) })).not.toThrow();
  });
});

describe("SlideInput", () => {
  it("accepts valid slide", () => {
    const slide = {
      deck_id: validUuid,
      title: "Slide 1",
      content: "<p>Hi</p>",
    };
    expect(() => SlideInput.parse(slide)).not.toThrow();
    expect(SlideInput.parse(slide)).toEqual(slide);
  });

  it("rejects invalid deck_id (not UUID)", () => {
    expect(() =>
      SlideInput.parse({ deck_id: "x", title: "T", content: "C" })
    ).toThrow();
  });

  it("rejects empty title", () => {
    expect(() =>
      SlideInput.parse({ deck_id: validUuid, title: "", content: "<p>x</p>" })
    ).toThrow();
  });

  it("rejects empty content", () => {
    expect(() =>
      SlideInput.parse({ deck_id: validUuid, title: "T", content: "" })
    ).toThrow();
  });

  it("rejects content over 5000 chars", () => {
    expect(() =>
      SlideInput.parse({
        deck_id: validUuid,
        title: "T",
        content: "x".repeat(5001),
      })
    ).toThrow();
  });

  it("accepts content at max length 5000", () => {
    expect(() =>
      SlideInput.parse({
        deck_id: validUuid,
        title: "T",
        content: "x".repeat(5000),
      })
    ).not.toThrow();
  });
});
