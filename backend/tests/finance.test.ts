import { describe, expect, it } from "vitest";
import Decimal from "decimal.js";
import {
  calculateNetClosingBalance,
  calculateTripBalance,
  toDecimal,
} from "@/services/ledger.service";

describe("Financial Calculation Engine (Excel Parity)", () => {
  it("matches Master_Entries sample row calculations exactly", () => {
    // Row 2: HARISH MALI
    expect(
      calculateTripBalance({
        offAdv: 630,
        custAdv: 0,
        daPay: 1200,
        fuel: 500,
        tollParking: 0,
        other: 130,
        da: 550,
        cashJama: 0,
      }).toFixed(2)
    ).toBe("-1750.00");

    // Row 3: BHARAT MAHAJAN (with negative DA PAY = -1191)
    expect(
      calculateTripBalance({
        offAdv: 800,
        custAdv: 0,
        daPay: -1191,
        fuel: 454,
        tollParking: 0,
        other: 110,
        da: 400,
        cashJama: 0,
      }).toFixed(2)
    ).toBe("1027.00");

    // Row 4: GANESH SOLANKE
    expect(
      calculateTripBalance({
        offAdv: 1200,
        custAdv: 1000,
        daPay: 0,
        fuel: 2200,
        tollParking: 0,
        other: 0,
        da: 400,
        cashJama: 0,
      }).toFixed(2)
    ).toBe("-400.00");

    // Row 5: BHARAT MAHAJAN
    expect(
      calculateTripBalance({
        offAdv: 1419,
        custAdv: 3750,
        daPay: 0,
        fuel: 1419,
        tollParking: 0,
        other: 0,
        da: 600,
        cashJama: 3750,
      }).toFixed(2)
    ).toBe("-600.00");

    // Row 6: SHUBHAM BOKAN
    expect(
      calculateTripBalance({
        offAdv: 2700,
        custAdv: 3800,
        daPay: 0,
        fuel: 2500,
        tollParking: 250,
        other: 0,
        da: 500,
        cashJama: 3500,
      }).toFixed(2)
    ).toBe("-250.00");

    // Row 7: BHARAT MAHAJAN
    expect(
      calculateTripBalance({
        offAdv: 1900,
        custAdv: 1000,
        daPay: 0,
        fuel: 2100,
        tollParking: 0,
        other: 0,
        da: 1100,
        cashJama: 0,
      }).toFixed(2)
    ).toBe("-300.00");
  });

  it("matches Single_Driver_Ledger running balance for BHARAT MAHAJAN", () => {
    const opening = toDecimal("1355");
    const r1 = opening.plus("1027");
    const r2 = r1.plus("-600");
    const r3 = r2.plus("-300");

    expect(r1.toFixed(2)).toBe("2382.00");
    expect(r2.toFixed(2)).toBe("1782.00");
    expect(r3.toFixed(2)).toBe("1482.00");

    const net = calculateNetClosingBalance("1355", {
      offAdv: 4119,
      custAdv: 4750,
      daPay: -1191,
      fuel: 3973,
      tollParking: 0,
      other: 110,
      da: 2100,
      cashJama: 3750,
    });
    expect(net.toFixed(2)).toBe("1482.00");
  });

  it("avoids JavaScript floating-point precision drift", () => {
    const bal = calculateTripBalance({
      offAdv: "0.10",
      custAdv: "0.20",
      daPay: "0.00",
      fuel: "0.30",
      tollParking: "0.00",
      other: "0.00",
      da: "0.00",
      cashJama: "0.00",
    });
    expect(bal.equals(new Decimal(0))).toBe(true);
  });
});
