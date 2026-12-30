import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { SYMBOLS, initials, isSymbolKind, resolveSymbol, symbolFor } from "./FurnitureSymbol";

describe("symbolFor: drawing matched from the item name", () => {
  it.each([
    ["Sink", "sink"],
    ["Washbasin", "sink"],
    ["Bathroom vanity", "sink"],
    ["Kitchen sink", "kitchen-sink"],
    ["Shower", "shower"],
    ["Walk-in shower", "shower"],
    ["Bathtub", "bathtub"],
    ["Toilet", "toilet"],
    ["Dishwasher", "dishwasher"],
    ["Washing machine", "washing-machine"],
    ["Tumble dryer", "washing-machine"],
    ["Stove", "stove"],
    ["Oven", "stove"],
    ["Fridge", "fridge"],
    ["Kitchen island", "counter"],
    ["Baby crib", "crib"],
    ["Ottoman", "bench"],
    ["Footstool", "bench"],
    ["Upright piano", "piano"],
    ["Area rug", "rug"],
    ["Wall shelves", "bookshelf"],
    // existing names keep their drawings
    ["Double bed", "bed"],
    ["Bedside table", "nightstand"],
    ["Desk", "desk"],
    ["Office chair", "chair"],
    ["TV stand", "tv"],
    ["Floor lamp", "lamp"],
    // words that only contain a keyword don't match it
    ["Storage", "generic"],
    ["Bathroom mirror", "generic"],
    ["Arrangement", "generic"],
  ])("%s → %s", (name, kind) => {
    expect(symbolFor(name)).toBe(kind);
  });
});

describe("resolveSymbol", () => {
  it("prefers the admin's choice over the name", () => {
    expect(resolveSymbol({ name: "Vanity unit", symbol: "cabinet" })).toBe("cabinet");
  });
  it("falls back to the name when no symbol is chosen", () => {
    expect(resolveSymbol({ name: "Shower", symbol: null })).toBe("shower");
    expect(resolveSymbol({ name: "Shower" })).toBe("shower");
    expect(resolveSymbol(undefined)).toBe("generic");
  });
});

describe("initials for the plain box", () => {
  it.each([
    ["Sink", "S"],
    ["Corner unit", "CU"],
    ["  tall   storage  unit ", "TS"],
    ["", ""],
  ])("%j → %j", (name, out) => {
    expect(initials(name)).toBe(out);
  });
});

describe("isSymbolKind", () => {
  it("accepts known symbols only", () => {
    expect(isSymbolKind("shower")).toBe(true);
    expect(isSymbolKind("toString")).toBe(false);
    expect(isSymbolKind("")).toBe(false);
    expect(isSymbolKind(null)).toBe(false);
  });
});

describe("database constraint", () => {
  it("allows exactly the symbols the app can draw", () => {
    const sql = readFileSync(new URL("../../supabase/migrations/20261230100000_furniture_symbol.sql", import.meta.url), "utf8");
    const listed = [...sql.slice(sql.indexOf("check (symbol in")).matchAll(/'([a-z-]+)'/g)].map((m) => m[1]);
    expect([...listed].sort()).toEqual(SYMBOLS.map(([k]) => k as string).sort());
  });
});
