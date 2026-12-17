import { describe, expect, it } from "vitest";
import {
  createTripEntrySchema,
  updateTripEntrySchema,
  loginSchema,
} from "@/validators/schemas";

describe("Zod Validation Schemas", () => {
  it("accepts valid trip entry with negative DA PAY", () => {
    const parsed = createTripEntrySchema.parse({
      date: "2026-12-02",
      driverId: "drv_1",
      vehicleId: "veh_1",
      tripDetails: "CO TO SASWAD RETURN - CR",
      offAdv: "800",
      custAdv: "0",
      daPay: "-1191",
      fuel: "454",
      tollParking: "0",
      other: "110",
      da: "400",
      cashJama: "0",
    });
    expect(parsed.daPay).toBe("-1191");
  });

  it("rejects trip entry update without audit reason", () => {
    const res = updateTripEntrySchema.safeParse({
      fuel: "500",
      reason: "",
    });
    expect(res.success).toBe(false);
  });

  it("rejects invalid login input", () => {
    const res = loginSchema.safeParse({ username: "a", password: "12" });
    expect(res.success).toBe(false);
  });
});
