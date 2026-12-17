import { describe, expect, it } from "vitest";
import ExcelJS from "exceljs";
import { parseMasterEntriesWorkbook } from "@/services/excel-import.service";

describe("Excel Import Validation & Duplicate Detection", () => {
  it("validates Master_Entries rows, detects duplicates, and flags unknown drivers", async () => {
    const wb = new ExcelJS.Workbook();
    const sheet = wb.addWorksheet("Master_Entries");
    sheet.addRow([
      "DATE",
      "DRIVER",
      "CAR",
      "TRIP DETAILS",
      "OFF ADV",
      "CUST ADV",
      "START KM",
      "FUEL",
      "TOLL/P",
      "OTHER",
      "DA",
      "CASH JAMA",
      "BALANCE",
      "REMARK",
    ]);
    // Valid row
    sheet.addRow([
      "2026-12-02",
      "BHARAT MAHAJAN",
      "4685",
      "CO TO SASWAD RETURN - CR",
      800,
      0,
      45120,
      454,
      0,
      110,
      400,
      0,
      -164,
      "",
    ]);
    // Duplicate of row above
    sheet.addRow([
      "2026-12-02",
      "BHARAT MAHAJAN",
      "4685",
      "CO TO SASWAD RETURN - CR",
      800,
      0,
      45120,
      454,
      0,
      110,
      400,
      0,
      -164,
      "",
    ]);
    // Invalid driver
    sheet.addRow([
      "2026-12-03",
      "UNKNOWN DRIVER",
      "4685",
      "SOME TRIP",
      500,
      0,
      0,
      200,
      0,
      0,
      100,
      0,
      200,
      "",
    ]);

    const buffer = (await wb.xlsx.writeBuffer()) as ArrayBuffer;

    const result = await parseMasterEntriesWorkbook(
      buffer,
      [{ id: "d1", name: "BHARAT MAHAJAN" }],
      [{ id: "v1", registrationNumber: "4685" }],
      new Set()
    );

    expect(result.totalRows).toBe(3);
    expect(result.validCount).toBe(1);
    expect(result.duplicateCount).toBe(1);
    expect(result.invalidCount).toBe(1);
    expect(result.rows[0].tripBalance).toBe("-164.00");
    expect(result.rows[0].startKm).toBe("45120.00");
    expect(result.rows[1].isDuplicate).toBe(true);
    expect(result.rows[2].errors[0]).toContain("Driver not found");
  });
});
