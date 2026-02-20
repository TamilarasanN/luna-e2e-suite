import { describe, it, expect } from "vitest";
import { sanitizeHtml } from "../src/lib/sanitize";

describe("sanitizeHtml (DOMPurify wrapper)", () => {
  it("removes onerror so no alert is triggered", () => {
    const out = sanitizeHtml(`<img src=x onerror=alert(1)>`);
    expect(out).not.toContain("onerror");
  });

  it("strips script and onerror so XSS payload is safe", () => {
    const payload = `<img src=x onerror=alert(1)>`;
    const out = sanitizeHtml(payload);
    expect(out).not.toContain("onerror");
    expect(out).not.toMatch(/alert\s*\(/);
  });

  it("removes onclick and onload (FORBID_ATTR)", () => {
    expect(sanitizeHtml('<div onclick="alert(1)">x</div>')).not.toContain("onclick");
    expect(sanitizeHtml('<body onload="alert(1)">x</body>')).not.toContain("onload");
  });

  it("allows safe HTML (tags and attributes)", () => {
    const html = "<p>Hello <b>World</b></p>";
    expect(sanitizeHtml(html)).toBe(html);
  });

  it("handles empty string", () => {
    expect(sanitizeHtml("")).toBe("");
  });
});
