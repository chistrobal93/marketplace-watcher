import { describe, it, expect } from "vitest";
import fixture from "./fixtures/marketplace-graphql.json";
import { parseGraphQLPayload, parseListingNode } from "../src/pipeline/parse";

describe("parseGraphQLPayload", () => {
  const listings = parseGraphQLPayload(fixture);

  it("extrae los listings del payload anidado (incluido el republicado)", () => {
    expect(listings.length).toBe(4);
  });

  it("normaliza todos los campos del primer listing", () => {
    const first = listings.find((l) => l.fbId === "1001");
    expect(first).toBeDefined();
    expect(first?.title).toContain("Fender Stratocaster");
    expect(first?.price).toBe(350000);
    expect(first?.currency).toBe("CLP");
    expect(first?.city).toBe("Santiago");
    expect(first?.url).toBe("https://www.facebook.com/marketplace/item/1001/");
    expect(first?.imageUrl).toContain("fender.jpg");
    expect(first?.seller).toEqual({
      fbId: "5001",
      name: "Juan Pérez",
      url: "https://www.facebook.com/5001",
    });
  });
});

describe("parseListingNode", () => {
  it("devuelve null si falta el id o el título", () => {
    expect(parseListingNode({ foo: "bar" })).toBeNull();
    expect(parseListingNode({ id: "9" })).toBeNull();
    expect(parseListingNode(null)).toBeNull();
  });

  it("parsea montos string con símbolos y separadores", () => {
    const parsed = parseListingNode({
      id: "7",
      marketplace_listing_title: "Notebook",
      listing_price: { amount: "$1.234.500", currency: "CLP" },
    });
    expect(parsed?.price).toBe(1234500);
  });

  it("acepta el listing tanto envuelto en .listing como al nivel del nodo", () => {
    const wrapped = parseListingNode({ listing: { id: "8", marketplace_listing_title: "X" } });
    expect(wrapped?.fbId).toBe("8");
  });

  it("extrae la descripción cuando viene presente", () => {
    const parsed = parseListingNode({
      id: "9",
      marketplace_listing_title: "Bajo",
      redacted_description: { text: "Como nuevo, ya se vendió" },
    });
    expect(parsed?.description).toBe("Como nuevo, ya se vendió");
  });
});
