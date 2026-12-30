import { describe, expect, it } from "vitest";
import { DEFAULT_PLANS, offersFrom } from "@shared/plans";

describe("the passes a page offers", () => {
  it("offers every tier the server sells", () => {
    expect(offersFrom(DEFAULT_PLANS).map(o => [o.tier, o.pricePaise, o.hasSends])).toEqual([
      ["starter", 14900, true],
      ["pro", 49900, true],
      ["proPlus", 99900, true],
      ["sprint90", 249900, true],
    ]);
  });

  it("shows only what an older server sells, at its price, with no send counts", () => {
    const older = { free: { creditsPerMonth: 2 }, pro: { pricePaise: 29900, days: 30, credits: 60 } };
    const offers = offersFrom(older);
    expect(offers).toHaveLength(1);
    expect(offers[0]).toMatchObject({ tier: "pro", name: "Pro", pricePaise: 29900, hasSends: false });
  });

  it("leaves out a tier taken off sale, and offers nothing before the server answers with plans", () => {
    expect(offersFrom({ ...DEFAULT_PLANS, proPlus: { ...DEFAULT_PLANS.proPlus, forSale: false } }).map(o => o.tier)).toEqual([
      "starter",
      "pro",
      "sprint90",
    ]);
    expect(offersFrom(undefined)).toEqual([]);
  });
});
