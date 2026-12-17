import ExcelJS from "exceljs";
import Decimal from "decimal.js";
import { calculateTripBalance, toDecimal } from "./ledger.service";

export interface ParsedImportRow {
  rowNumber: number;
  date: string;
  driverName: string;
  driverId: string | null;
  vehicleReg: string;
  vehicleId: string | null;
  tripDetails: string;
  offAdv: string;
  custAdv: string;
  startKm: string;
  fuel: string;
  tollParking: string;
  other: string;
  da: string;
  cashJama: string;
  tripBalance: string;
  remark: string;
  errors: string[];
  isDuplicate: boolean;
}

const REQUIRED_COLUMNS = [
  "DATE",
  "DRIVER",
  "CAR",
  "TRIP DETAILS",
  "OFF ADV",
  "CUST ADV",
  "FUEL",
  "TOLL/P",
  "OTHER",
  "DA",
  "CASH JAMA",
];

function cellToString(val: ExcelJS.CellValue): string {
  if (val === null || val === undefined) return "";
  if (typeof val === "object") {
    if ("result" in val && val.result !== undefined) return String(val.result);
    if ("text" in val && val.text !== undefined) return String(val.text);
    if (val instanceof Date) return val.toISOString().slice(0, 10);
  }
  return String(val).trim();
}

function parseExcelDate(val: ExcelJS.CellValue): string | null {
  if (val === null || val === undefined || val === "") return null;
  if (val instanceof Date && !Number.isNaN(val.getTime())) {
    return val.toISOString().slice(0, 10);
  }
  if (typeof val === "object" && "result" in val && val.result instanceof Date) {
    return val.result.toISOString().slice(0, 10);
  }
  if (typeof val === "number") {
    const utcDays = Math.floor(val - 25569);
    const d = new Date(utcDays * 86400 * 1000);
    if (!Number.isNaN(d.getTime())) return d.toISOString().slice(0, 10);
  }
  const str = cellToString(val);
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) return str;
  const parsed = new Date(str);
  if (!Number.isNaN(parsed.getTime())) return parsed.toISOString().slice(0, 10);
  return null;
}

function parseDecimalCell(val: ExcelJS.CellValue, fieldName: string, errors: string[]): Decimal {
  if (val === null || val === undefined || val === "") return new Decimal(0);
  let raw: unknown = val;
  if (typeof val === "object" && "result" in val && val.result !== undefined) {
    raw = val.result;
  }
  const cleaned = String(raw).replace(/,/g, "").trim();
  if (cleaned === "" || cleaned === "-") return new Decimal(0);
  if (!/^-?\d+(\.\d+)?$/.test(cleaned)) {
    errors.push(`Invalid number in ${fieldName}: "${cleaned}"`);
    return new Decimal(0);
  }
  return toDecimal(cleaned);
}

export async function parseMasterEntriesWorkbook(
  buffer: ArrayBuffer | Buffer,
  drivers: Array<{ id: string; name: string }>,
  vehicles: Array<{ id: string; registrationNumber: string }>,
  existingKeys: Set<string>
) {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer as ArrayBuffer);

  const sheet = workbook.getWorksheet("Master_Entries") || workbook.worksheets[0];
  if (!sheet) {
    throw new Error("Workbook does not contain any readable worksheet");
  }

  const headerRow = sheet.getRow(1);
  const colIndexMap = new Map<string, number>();
  headerRow.eachCell((cell, colNumber) => {
    const header = cellToString(cell.value).toUpperCase().replace(/\s+/g, " ");
    if (header) colIndexMap.set(header, colNumber);
  });

  const missingCols = REQUIRED_COLUMNS.filter((c) => !colIndexMap.has(c));
  if (missingCols.length > 0) {
    throw new Error(`Missing required columns in "${sheet.name}": ${missingCols.join(", ")}`);
  }

  const driverMap = new Map(
    drivers.map((d) => [d.name.trim().toUpperCase().replace(/\s+/g, " "), d])
  );
  const vehicleMap = new Map(
    vehicles.map((v) => [v.registrationNumber.trim().toUpperCase(), v])
  );

  const rows: ParsedImportRow[] = [];
  const seenKeys = new Set<string>(existingKeys);

  sheet.eachRow((row, rowNumber) => {
    if (rowNumber === 1) return;

    const get = (colName: string) => {
      const idx = colIndexMap.get(colName);
      return idx ? row.getCell(idx).value : null;
    };

    const driverRaw = cellToString(get("DRIVER"));
    const carRaw = cellToString(get("CAR"));
    const tripDetails = cellToString(get("TRIP DETAILS"));
    const dateRaw = get("DATE");

    if (!driverRaw && !carRaw && !tripDetails) {
      return;
    }

    const errors: string[] = [];
    const dateStr = parseExcelDate(dateRaw);
    if (!dateStr) errors.push("Invalid or missing DATE");

    const normalizedDriver = driverRaw.toUpperCase().replace(/\s+/g, " ");
    const driverMatch = driverMap.get(normalizedDriver);
    if (!driverMatch) errors.push(`Driver not found: "${driverRaw}"`);

    const normalizedCar = carRaw.toUpperCase().replace(/\s+/g, "");
    const vehicleMatch = vehicleMap.get(normalizedCar);
    if (!vehicleMatch) errors.push(`Vehicle not found: "${carRaw}"`);

    if (!tripDetails) errors.push("TRIP DETAILS is required");

    const offAdv = parseDecimalCell(get("OFF ADV"), "OFF ADV", errors);
    const custAdv = parseDecimalCell(get("CUST ADV"), "CUST ADV", errors);
    const startKm = colIndexMap.has("START KM")
      ? parseDecimalCell(get("START KM"), "START KM", errors)
      : new Decimal(0);
    const fuel = parseDecimalCell(get("FUEL"), "FUEL", errors);
    const tollParking = parseDecimalCell(get("TOLL/P"), "TOLL/P", errors);
    const other = parseDecimalCell(get("OTHER"), "OTHER", errors);
    const da = parseDecimalCell(get("DA"), "DA", errors);
    const cashJama = parseDecimalCell(get("CASH JAMA"), "CASH JAMA", errors);
    const remark = cellToString(get("REMARK"));

    const tripBalance = calculateTripBalance({
      offAdv,
      custAdv,
      fuel,
      tollParking,
      other,
      da,
      cashJama,
    });

    const dupKey = [
      dateStr || "",
      driverMatch?.id || normalizedDriver,
      vehicleMatch?.id || normalizedCar,
      tripDetails.toUpperCase(),
      offAdv.toFixed(2),
      custAdv.toFixed(2),
      fuel.toFixed(2),
      da.toFixed(2),
      cashJama.toFixed(2),
    ].join("|");

    const isDuplicate = seenKeys.has(dupKey);
    if (!isDuplicate) seenKeys.add(dupKey);

    rows.push({
      rowNumber,
      date: dateStr || "",
      driverName: driverMatch?.name || driverRaw,
      driverId: driverMatch?.id || null,
      vehicleReg: vehicleMatch?.registrationNumber || carRaw,
      vehicleId: vehicleMatch?.id || null,
      tripDetails,
      offAdv: offAdv.toFixed(2),
      custAdv: custAdv.toFixed(2),
      startKm: startKm.toFixed(2),
      fuel: fuel.toFixed(2),
      tollParking: tollParking.toFixed(2),
      other: other.toFixed(2),
      da: da.toFixed(2),
      cashJama: cashJama.toFixed(2),
      tripBalance: tripBalance.toFixed(2),
      remark,
      errors,
      isDuplicate,
    });
  });

  return {
    sheetName: sheet.name,
    totalRows: rows.length,
    validCount: rows.filter((r) => r.errors.length === 0 && !r.isDuplicate).length,
    invalidCount: rows.filter((r) => r.errors.length > 0).length,
    duplicateCount: rows.filter((r) => r.isDuplicate).length,
    rows,
  };
}
