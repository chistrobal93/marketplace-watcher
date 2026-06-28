import { describe, it, expect } from "vitest";
import { dedupInBatch, partitionByKnown } from "../src/pipeline/dedup";
import type { NormalizedListing } from "../src/types";

const mk = (fbId: string): NormalizedListing => ({
  fbId,
  title: "t",
  description: null,
  price: 1,
  currency: "CLP",
  city: null,
  url: "u",
  category: null,
  imageUrl: null,
  seller: null,
  raw: null,
});

describe("dedupInBatch", () => {
  it("elimina duplicados por fbId conservando el primero", () => {
    const out = dedupInBatch([mk("a"), mk("b"), mk("a")]);
    expect(out.map((l) => l.fbId)).toEqual(["a", "b"]);
  });
});

describe("partitionByKnown", () => {
  it("separa nuevos de conocidos según el set de IDs existentes", () => {
    const { fresh, known } = partitionByKnown([mk("a"), mk("b"), mk("c")], new Set(["b"]));
    expect(fresh.map((l) => l.fbId)).toEqual(["a", "c"]);
    expect(known.map((l) => l.fbId)).toEqual(["b"]);
  });
});
