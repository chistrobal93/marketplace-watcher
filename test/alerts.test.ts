import { describe, it, expect } from "vitest";
import { alertKeyboard, formatAlert } from "../src/notify/alerts";
import type { NormalizedListing } from "../src/types";

const listing: NormalizedListing = {
  fbId: "1001",
  title: "Fuzz <Big Muff> & más",
  description: null,
  price: 350000,
  currency: "CLP",
  city: "Santiago",
  url: "https://fb/item/1001/",
  category: null,
  imageUrl: null,
  seller: { fbId: "5", name: "Juan", url: null },
  raw: null,
};

describe("formatAlert", () => {
  it("escapa HTML y muestra precio, score y margen", () => {
    const text = formatAlert(listing, { score: 80, estimatedMargin: 0.3, reasons: ["buen margen"] });
    expect(text).toContain("Fuzz &lt;Big Muff&gt; &amp; más");
    expect(text).toContain("350.000");
    expect(text).toContain("Score 80/100");
    expect(text).toContain("margen ~30%");
    expect(text).toContain("https://fb/item/1001/");
  });

  it("genera una alerta cruda sin bloque de score", () => {
    const text = formatAlert(listing);
    expect(text).not.toContain("Score");
    expect(text).toContain("Fuzz");
  });
});

describe("alertKeyboard", () => {
  it("incluye los cuatro botones de feedback con su callback_data", () => {
    const kb = alertKeyboard("1001");
    const data = kb.inline_keyboard.flat().map((b) => ("callback_data" in b ? b.callback_data : ""));
    expect(data).toContain("fb:up:1001");
    expect(data).toContain("fb:down:1001");
    expect(data).toContain("fb:why:1001");
    expect(data).toContain("fb:bought:1001");
  });
});
