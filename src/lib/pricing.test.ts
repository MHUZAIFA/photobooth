import { describe, expect, it } from "vitest";
import { parsePriceLabel } from "./pricing";

describe("parsePriceLabel", () => {
  it("reads symbol and code labels", () => {
    expect(parsePriceLabel("$4.99")).toEqual({ currency: "usd", cents: 499 });
    expect(parsePriceLabel("€5")).toEqual({ currency: "eur", cents: 500 });
    expect(parsePriceLabel("£4.5")).toEqual({ currency: "gbp", cents: 450 });
    expect(parsePriceLabel("4.99 CAD")).toEqual({ currency: "cad", cents: 499 });
    expect(parsePriceLabel("$4.99 AUD")).toEqual({ currency: "aud", cents: 499 });
  });

  it("rejects labels it can't charge", () => {
    for (const bad of ["4.99", "five dollars", "$0", "$4.999", ""]) expect(parsePriceLabel(bad), bad).toBeNull();
  });
});
