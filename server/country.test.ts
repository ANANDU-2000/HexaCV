import { describe, expect, it } from "vitest";
import * as db from "./db";

describe("Global Country Management System", () => {
  it("retrieves list of active countries", async () => {
    const list = await db.getCountries();
    expect(list.length).toBeGreaterThan(0);
    
    // Check that priority country India is present
    const india = list.find((c) => c.code === "IN");
    expect(india).toBeDefined();
    expect(india?.name).toBe("India");
    expect(india?.dialCode).toBe("+91");
  });

  it("retrieves states/subdivisions for a country code", async () => {
    const usStates = await db.getStatesByCountry("US");
    expect(usStates.length).toBe(51); // 50 states + DC
    
    const caStates = await db.getStatesByCountry("CA");
    expect(caStates.length).toBe(13); // provinces & territories
  });

  it("retrieves localized country settings", async () => {
    const inSettings = await db.getCountrySettings("IN");
    expect(inSettings).toBeDefined();
    expect(inSettings?.dateFormat).toBe("DD/MM/YYYY");
    expect(inSettings?.addressFormat).toContain("India");
  });

  it("retrieves regional ATS transition rules", async () => {
    const rule = await db.getCountryAtsRules("IN", "US");
    expect(rule).toBeDefined();
    expect(rule?.keywords).toContain("Managed");
    expect(rule?.regionalTerminology).toMatchObject({
      "CV": "Resume",
      "PIN Code": "ZIP Code"
    });
  });
});
