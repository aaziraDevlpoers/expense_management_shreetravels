import { describe, expect, it } from "vitest";
import Decimal from "decimal.js";
import {
  calculateNetClosingBalance,
  calculateTripBalance,
  toDecimal,
} from "@/services/ledger.service";

describe("Financial Calculation Engine (START KM excluded from balance)", () => {
  it("calculates trip balance as (OFF ADV + CUST ADV) - (FUEL + TOLL/P + OTHER + DA + CASH JAMA)", () => {
    // Row 2: HARISH MALI (without DA PAY)
    expect(
      calculateTripBalance({
        offAdv: 630,
        custAdv: 0,
        fuel: 500,
        tollParking: 0,
        other: 130,
        da: 550,
        cashJama: 0,
      }).toFixed(2)
    ).toBe("-550.00");

    // Row 4: GANESH SOLANKE
    expect(
      calculateTripBalance({
        offAdv: 1200,
        custAdv: 1000,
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
        fuel: 2500,
        tollParking: 250,
        other: 0,
        da: 500,
        cashJama: 3500,
      }).toFixed(2)
    ).toBe("-250.00");
  });

  it("calculates Single_Driver_Ledger net closing balance accurately", () => {
    const opening = toDecimal("1355");
    const r1 = opening.plus("-164");
    const r2 = r1.plus("-600");
    const r3 = r2.plus("-300");

    expect(r3.toFixed(2)).toBe("291.00");

    const net = calculateNetClosingBalance("1355", {
      offAdv: 4119,
      custAdv: 4750,
      fuel: 3973,
      tollParking: 0,
      other: 110,
      da: 2100,
      cashJama: 3750,
    });
    expect(net.toFixed(2)).toBe("291.00");
  });

  it("avoids JavaScript floating-point precision drift", () => {
    const bal = calculateTripBalance({
      offAdv: "0.10",
      custAdv: "0.20",
      fuel: "0.30",
      tollParking: "0.00",
      other: "0.00",
      da: "0.00",
      cashJama: "0.00",
    });
    expect(bal.equals(new Decimal(0))).toBe(true);
  });
});
