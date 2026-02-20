import fs from "node:fs";

export function validatePdf(filePath: string, expectedTitle: string) {
  const buf = fs.readFileSync(filePath);
  if (buf.subarray(0, 5).toString("utf8") !== "%PDF-") throw new Error("Not a PDF");
  const text = buf.toString("latin1");
  if (!text.includes(expectedTitle)) throw new Error("PDF missing title");
}
