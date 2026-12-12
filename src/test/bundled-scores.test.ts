import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { scoreUrlFor } from "@/lib/bundled-scores";

describe("scoreUrlFor", () => {
  it("prefers a url stored on the piece", () => {
    expect(scoreUrlFor({ title: "Maple Leaf Rag", musicxml_url: "https://example.com/x.xml" })).toBe("https://example.com/x.xml");
  });
  it("falls back to a bundled score that exists on disk", () => {
    const url = scoreUrlFor({ title: "Gymnopédie No. 1", musicxml_url: null });
    expect(url).toMatch(/^\/scores\//);
    expect(existsSync(`public${url}`)).toBe(true);
  });
  it("returns null for pieces with no score so the demo is used", () => {
    expect(scoreUrlFor({ title: "Aura Lee (pop ballad arrangement)", musicxml_url: null })).toBeNull();
  });
});
