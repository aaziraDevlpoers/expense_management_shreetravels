import type { Request, Response } from "express";
import ExcelJS from "exceljs";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { prisma } from "../config/prisma";
import { handleApiError, requireAuth } from "../middleware/auth";
import { parseMasterEntriesWorkbook } from "../services/excel-import.service";
import { generateNextEntryCode } from "../services/code-gen.service";
import { formatINR, recalculateDriverLedger } from "../services/ledger.service";
import { writeAuditLog } from "../services/audit.service";
import { getDriverSummaryData } from "../services/summary.service";

function styleHeaderRow(row: ExcelJS.Row, fillHex = "FF234675") {
  row.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 10 };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: fillHex } };
    cell.alignment = { vertical: "middle", horizontal: "center" };
    cell.border = {
      top: { style: "thin", color: { argb: "FFD0D7E5" } },
      bottom: { style: "thin", color: { argb: "FFD0D7E5" } },
    };
  });
  row.height = 24;
}

function sanitizeExcelCell(val: string | null | undefined): string {
  if (!val) return "";
  return /^[=+\-@\t\r]/.test(val) ? `'${val}` : val;
}

export async function importExcel(req: Request, res: Response) {
  try {
    const ctx = await requireAuth(req, ["ADMIN"]);
    const file = req.file;
    const mode = (req.body?.mode as string) || "preview";

    if (!file) {
      return res.status(400).json({ error: "Excel file is required" });
    }
    if (!file.originalname.toLowerCase().endsWith(".xlsx")) {
      return res.status(400).json({ error: "Only .xlsx files are allowed" });
    }
    if (
      file.buffer.length < 4 ||
      file.buffer[0] !== 0x50 ||
      file.buffer[1] !== 0x4b ||
      file.buffer[2] !== 0x03 ||
      file.buffer[3] !== 0x04
    ) {
      return res.status(400).json({ error: "Invalid .xlsx file format" });
    }

    const [drivers, vehicles, existingEntries] = await Promise.all([
      prisma.driver.findMany({ select: { id: true, name: true } }),
      prisma.vehicle.findMany({ select: { id: true, registrationNumber: true } }),
      prisma.tripEntry.findMany({
        select: {
          date: true,
          driverId: true,
          vehicleId: true,
          tripDetails: true,
          offAdv: true,
          custAdv: true,
          fuel: true,
          da: true,
          cashJama: true,
        },
      }),
    ]);

    const existingKeys = new Set(
      existingEntries.map((e) =>
        [
          e.date.toISOString().slice(0, 10),
          e.driverId,
          e.vehicleId,
          e.tripDetails.trim().toUpperCase(),
          Number(e.offAdv).toFixed(2),
          Number(e.custAdv).toFixed(2),
          Number(e.fuel).toFixed(2),
          Number(e.da).toFixed(2),
          Number(e.cashJama).toFixed(2),
        ].join("|")
      )
    );

    const parsed = await parseMasterEntriesWorkbook(file.buffer, drivers, vehicles, existingKeys);

    if (mode !== "confirm") {
      return res.json(parsed);
    }

    const validRows = parsed.rows.filter(
      (r) => r.errors.length === 0 && !r.isDuplicate && r.driverId && r.vehicleId
    );

    if (validRows.length === 0) {
      return res.status(400).json({ error: "No valid non-duplicate rows to import" });
    }

    const importedCount = await prisma.$transaction(async (tx) => {
      const affectedDriverIds = new Set<string>();

      for (const row of validRows) {
        const entryCode = await generateNextEntryCode(tx);
        await tx.tripEntry.create({
          data: {
            entryCode,
            date: new Date(`${row.date}T00:00:00.000Z`),
            driverId: row.driverId!,
            vehicleId: row.vehicleId!,
            tripDetails: row.tripDetails,
            offAdv: row.offAdv,
            custAdv: row.custAdv,
            daPay: row.daPay,
            fuel: row.fuel,
            tollParking: row.tollParking,
            other: row.other,
            da: row.da,
            cashJama: row.cashJama,
            tripBalance: row.tripBalance,
            runningBalance: "0.00",
            remark: row.remark || null,
            createdById: ctx.user.id,
            updatedById: ctx.user.id,
          },
        });
        affectedDriverIds.add(row.driverId!);
      }

      for (const driverId of affectedDriverIds) {
        await recalculateDriverLedger(tx, driverId);
      }

      await writeAuditLog(tx, {
        userId: ctx.user.id,
        userName: ctx.user.name,
        userRole: ctx.user.role,
        action: "IMPORT",
        entityType: "TripEntry",
        entityId: file.originalname,
        updatedValues: {
          fileName: file.originalname,
          importedCount: validRows.length,
          skippedInvalid: parsed.invalidCount,
          skippedDuplicate: parsed.duplicateCount,
        },
        reason: `Excel import from ${file.originalname}`,
      });

      return validRows.length;
    });

    return res.json({
      importedCount,
      skippedInvalid: parsed.invalidCount,
      skippedDuplicate: parsed.duplicateCount,
    });
  } catch (error) {
    return handleApiError(res, error);
  }
}

export async function exportExcel(req: Request, res: Response) {
  try {
    await requireAuth(req, ["ADMIN", "BPO"]);
    const type = (req.query.type as string) || "master";
    const driverId = req.query.driverId as string | undefined;
    const vehicleId = req.query.vehicleId as string | undefined;
    const fromDate = req.query.fromDate as string | undefined;
    const toDate = req.query.toDate as string | undefined;

    const workbook = new ExcelJS.Workbook();
    workbook.creator = "Driver Hisob System";
    workbook.created = new Date();

    let filename = `driver-hisob-${type}.xlsx`;

    if (type === "summary") {
      const data = await getDriverSummaryData({ fromDate, toDate });
      const sheet = workbook.addWorksheet("Driver_Summary");
      const header = sheet.addRow([
        "DRIVER NAME",
        "OPENING BAL",
        "OFF ADV",
        "CUST ADV",
        "DA PAY",
        "FUEL",
        "TOLL/P",
        "OTHER",
        "DA",
        "CASH JAMA",
        "NET BALANCE",
      ]);
      styleHeaderRow(header);

      for (const r of data.rows) {
        const row = sheet.addRow([
          sanitizeExcelCell(r.driverName),
          Number(r.openingBal),
          Number(r.offAdv),
          Number(r.custAdv),
          Number(r.daPay),
          Number(r.fuel),
          Number(r.tollParking),
          Number(r.other),
          Number(r.da),
          Number(r.cashJama),
          Number(r.netBalance),
        ]);
        for (let c = 2; c <= 11; c++) row.getCell(c).numFmt = "#,##0.00";
      }

      const totalRow = sheet.addRow([
        "TOTAL",
        Number(data.totals.openingBal),
        Number(data.totals.offAdv),
        Number(data.totals.custAdv),
        Number(data.totals.daPay),
        Number(data.totals.fuel),
        Number(data.totals.tollParking),
        Number(data.totals.other),
        Number(data.totals.da),
        Number(data.totals.cashJama),
        Number(data.totals.netBalance),
      ]);
      totalRow.font = { bold: true };
      for (let c = 2; c <= 11; c++) totalRow.getCell(c).numFmt = "#,##0.00";
      sheet.columns.forEach((col) => (col.width = 16));
      sheet.getColumn(1).width = 24;
    } else if (type === "ledger" && driverId) {
      const driver = await prisma.driver.findUnique({ where: { id: driverId } });
      if (!driver) {
        return res.status(404).json({ error: "Driver not found" });
      }
      filename = `ledger-${driver.name.replace(/\s+/g, "_")}.xlsx`;

      const where: Record<string, unknown> = { driverId };
      if (fromDate || toDate) {
        where.date = {
          ...(fromDate ? { gte: new Date(fromDate) } : {}),
          ...(toDate ? { lte: new Date(toDate) } : {}),
        };
      }
      const entries = await prisma.tripEntry.findMany({
        where,
        include: { vehicle: { select: { registrationNumber: true } } },
        orderBy: [{ date: "asc" }, { createdAt: "asc" }, { id: "asc" }],
      });

      const sheet = workbook.addWorksheet("Single_Driver_Ledger");
      sheet.addRow(["DRIVER:", sanitizeExcelCell(driver.name), "DRIVER ID:", driver.driverCode]);
      sheet.addRow(["OPENING BALANCE:", Number(driver.openingBalance)]);
      sheet.addRow([]);

      const header = sheet.addRow([
        "DATE",
        "CAR",
        "TRIP DETAILS",
        "OFF ADV",
        "CUST ADV",
        "DA PAY",
        "FUEL",
        "TOLL/P",
        "OTHER",
        "DA",
        "CASH JAMA",
        "TRIP BALANCE",
        "RUNNING BALANCE",
        "REMARK",
      ]);
      styleHeaderRow(header, "FF4B5C92");

      sheet.addRow([
        "",
        "",
        "OPENING BALANCE",
        null,
        null,
        null,
        null,
        null,
        null,
        null,
        null,
        null,
        Number(driver.openingBalance),
        "",
      ]);

      for (const e of entries) {
        const row = sheet.addRow([
          e.date.toISOString().slice(0, 10),
          sanitizeExcelCell(e.vehicle.registrationNumber),
          sanitizeExcelCell(e.tripDetails),
          Number(e.offAdv),
          Number(e.custAdv),
          Number(e.daPay),
          Number(e.fuel),
          Number(e.tollParking),
          Number(e.other),
          Number(e.da),
          Number(e.cashJama),
          Number(e.tripBalance),
          Number(e.runningBalance),
          sanitizeExcelCell(e.remark),
        ]);
        for (let c = 4; c <= 13; c++) row.getCell(c).numFmt = "#,##0.00";
      }
      sheet.columns.forEach((col) => (col.width = 14));
      sheet.getColumn(3).width = 34;
    } else {
      const where: Record<string, unknown> = {};
      if (driverId) where.driverId = driverId;
      if (vehicleId) where.vehicleId = vehicleId;
      if (fromDate || toDate) {
        where.date = {
          ...(fromDate ? { gte: new Date(fromDate) } : {}),
          ...(toDate ? { lte: new Date(toDate) } : {}),
        };
      }

      const entries = await prisma.tripEntry.findMany({
        where,
        include: {
          driver: { select: { name: true } },
          vehicle: { select: { registrationNumber: true } },
          createdBy: { select: { name: true } },
        },
        orderBy: [{ date: "desc" }, { createdAt: "desc" }],
      });

      const sheet = workbook.addWorksheet("Master_Entries");
      const header = sheet.addRow([
        "ENTRY ID",
        "DATE",
        "DRIVER",
        "CAR",
        "TRIP DETAILS",
        "OFF ADV",
        "CUST ADV",
        "DA PAY",
        "FUEL",
        "TOLL/P",
        "OTHER",
        "DA",
        "CASH JAMA",
        "BALANCE",
        "REMARK",
        "CREATED BY",
      ]);
      styleHeaderRow(header);

      for (const e of entries) {
        const row = sheet.addRow([
          e.entryCode,
          e.date.toISOString().slice(0, 10),
          sanitizeExcelCell(e.driver.name),
          sanitizeExcelCell(e.vehicle.registrationNumber),
          sanitizeExcelCell(e.tripDetails),
          Number(e.offAdv),
          Number(e.custAdv),
          Number(e.daPay),
          Number(e.fuel),
          Number(e.tollParking),
          Number(e.other),
          Number(e.da),
          Number(e.cashJama),
          Number(e.tripBalance),
          sanitizeExcelCell(e.remark),
          sanitizeExcelCell(e.createdBy.name),
        ]);
        for (let c = 6; c <= 14; c++) row.getCell(c).numFmt = "#,##0.00";
      }
      sheet.columns.forEach((col) => (col.width = 14));
      sheet.getColumn(3).width = 22;
      sheet.getColumn(5).width = 34;
    }

    const buffer = await workbook.xlsx.writeBuffer();
    res.setHeader(
      "Content-Type",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
    );
    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
    return res.send(Buffer.from(buffer));
  } catch (error) {
    return handleApiError(res, error);
  }
}

export async function exportPdf(req: Request, res: Response) {
  try {
    await requireAuth(req, ["ADMIN", "BPO"]);
    const type = (req.query.type as string) || "summary";
    const driverId = req.query.driverId as string | undefined;
    const fromDate = req.query.fromDate as string | undefined;
    const toDate = req.query.toDate as string | undefined;

    const doc = new jsPDF({ orientation: "landscape", unit: "pt", format: "a4" });
    const dateRangeLabel =
      fromDate || toDate ? `Period: ${fromDate || "Start"} to ${toDate || "Present"}` : "All Dates";

    if (type === "ledger" && driverId) {
      const driver = await prisma.driver.findUnique({ where: { id: driverId } });
      if (!driver) {
        return res.status(404).json({ error: "Driver not found" });
      }
      const where: Record<string, unknown> = { driverId };
      if (fromDate || toDate) {
        where.date = {
          ...(fromDate ? { gte: new Date(fromDate) } : {}),
          ...(toDate ? { lte: new Date(toDate) } : {}),
        };
      }
      const entries = await prisma.tripEntry.findMany({
        where,
        include: { vehicle: { select: { registrationNumber: true } } },
        orderBy: [{ date: "asc" }, { createdAt: "asc" }, { id: "asc" }],
      });

      doc.setFontSize(14);
      doc.text(`Driver Ledger — ${driver.name} (${driver.driverCode})`, 40, 38);
      doc.setFontSize(9);
      doc.text(
        `Opening Balance: Rs. ${formatINR(driver.openingBalance.toString())} | ${dateRangeLabel}`,
        40,
        54
      );

      autoTable(doc, {
        startY: 66,
        styles: { fontSize: 7.5, cellPadding: 3 },
        headStyles: { fillColor: [35, 70, 117] },
        head: [[
          "DATE",
          "CAR",
          "TRIP DETAILS",
          "OFF ADV",
          "CUST ADV",
          "DA PAY",
          "FUEL",
          "TOLL/P",
          "OTHER",
          "DA",
          "CASH JAMA",
          "TRIP BAL",
          "RUNNING BAL",
        ]],
        body: entries.map((e) => [
          e.date.toISOString().slice(0, 10),
          e.vehicle.registrationNumber,
          e.tripDetails,
          formatINR(e.offAdv.toString()),
          formatINR(e.custAdv.toString()),
          formatINR(e.daPay.toString()),
          formatINR(e.fuel.toString()),
          formatINR(e.tollParking.toString()),
          formatINR(e.other.toString()),
          formatINR(e.da.toString()),
          formatINR(e.cashJama.toString()),
          formatINR(e.tripBalance.toString()),
          formatINR(e.runningBalance.toString()),
        ]),
      });
    } else {
      const data = await getDriverSummaryData({ fromDate, toDate });
      doc.setFontSize(14);
      doc.text("Driver Hisob — Driver Summary Report", 40, 38);
      doc.setFontSize(9);
      doc.text(`${dateRangeLabel} | Generated: ${new Date().toISOString().slice(0, 10)}`, 40, 54);

      autoTable(doc, {
        startY: 66,
        styles: { fontSize: 8, cellPadding: 4 },
        headStyles: { fillColor: [35, 70, 117] },
        footStyles: { fillColor: [216, 226, 248], textColor: [0, 0, 0], fontStyle: "bold" },
        head: [[
          "DRIVER NAME",
          "OPENING BAL",
          "OFF ADV",
          "CUST ADV",
          "DA PAY",
          "FUEL",
          "TOLL/P",
          "OTHER",
          "DA",
          "CASH JAMA",
          "NET BALANCE",
        ]],
        body: data.rows.map((r) => [
          r.driverName,
          formatINR(r.openingBal),
          formatINR(r.offAdv),
          formatINR(r.custAdv),
          formatINR(r.daPay),
          formatINR(r.fuel),
          formatINR(r.tollParking),
          formatINR(r.other),
          formatINR(r.da),
          formatINR(r.cashJama),
          formatINR(r.netBalance),
        ]),
        foot: [[
          "TOTAL",
          formatINR(data.totals.openingBal),
          formatINR(data.totals.offAdv),
          formatINR(data.totals.custAdv),
          formatINR(data.totals.daPay),
          formatINR(data.totals.fuel),
          formatINR(data.totals.tollParking),
          formatINR(data.totals.other),
          formatINR(data.totals.da),
          formatINR(data.totals.cashJama),
          formatINR(data.totals.netBalance),
        ]],
      });
    }

    const pdfArrayBuffer = doc.output("arraybuffer");
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="driver-hisob-${type}.pdf"`);
    return res.send(Buffer.from(pdfArrayBuffer));
  } catch (error) {
    return handleApiError(res, error);
  }
}
