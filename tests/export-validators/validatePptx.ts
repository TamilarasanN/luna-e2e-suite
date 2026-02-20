import fs from "node:fs";
import AdmZip from "adm-zip";

/**
 * Validates PPTX as a valid ZIP with required structure and all slides.
 * @param filePath - Path to the .pptx file
 * @param firstSlideTitle - Expected text in slide1.xml (first slide title)
 * @param totalSlides - Expected number of slides (default 1); validates slide1.xml through slideN.xml exist
 */
export function validatePptx(
  filePath: string,
  firstSlideTitle: string,
  totalSlides: number = 1
) {
  const buf = fs.readFileSync(filePath);
  if (!(buf[0] === 0x50 && buf[1] === 0x4b)) throw new Error("Not a ZIP/PPTX");

  const zip = new AdmZip(buf);
  const names = zip.getEntries().map((e) => e.entryName);

  if (!names.includes("[Content_Types].xml")) throw new Error("Missing [Content_Types].xml");

  for (let n = 1; n <= totalSlides; n++) {
    const entry = `ppt/slides/slide${n}.xml`;
    if (!names.includes(entry)) throw new Error(`Missing ${entry}`);
  }

  const slide1 = zip.readAsText("ppt/slides/slide1.xml");
  if (!slide1.includes(firstSlideTitle)) throw new Error("slide1.xml missing expected text");
}
