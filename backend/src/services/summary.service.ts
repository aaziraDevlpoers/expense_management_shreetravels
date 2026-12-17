import Decimal from "decimal.js";
import { prisma } from "../config/prisma";
import { calculateNetClosingBalance, toDecimal } from "./ledger.service";
import type { DriverSummaryRow } from "../../../shared/types";

export type { DriverSummaryRow };

export async function getDriverSummaryData(options?: {
  fromDate?: string | null;
  toDate?: string | null;
  search?: string | null;
  status?: string | null;
}) {
  const driverWhere: Record<string, unknown> = {};
  if (options?.status === "ACTIVE" || options?.status === "INACTIVE") {
    driverWhere.status = options.status;
  }
  if (options?.search?.trim()) {
    const q = options.search.trim();
    driverWhere.OR = [
      { name: { contains: q, mode: "insensitive" } },
      { driverCode: { contains: q, mode: "insensitive" } },
    ];
  }

  const entryWhere: Record<string, unknown> = {};
  if (options?.fromDate || options?.toDate) {
    entryWhere.date = {
      ...(options.fromDate ? { gte: new Date(options.fromDate) } : {}),
      ...(options.toDate ? { lte: new Date(options.toDate) } : {}),
    };
  }

  const [drivers, grouped] = await Promise.all([
    prisma.driver.findMany({
      where: driverWhere,
      orderBy: { name: "asc" },
    }),
    prisma.tripEntry.groupBy({
      by: ["driverId"],
      where: entryWhere,
      _count: { id: true },
      _sum: {
        offAdv: true,
        custAdv: true,
        daPay: true,
        fuel: true,
        tollParking: true,
        other: true,
        da: true,
        cashJama: true,
      },
    }),
  ]);

  const map = new Map(grouped.map((g) => [g.driverId, g]));

  let totOpening = new Decimal(0);
  let totOffAdv = new Decimal(0);
  let totCustAdv = new Decimal(0);
  let totDaPay = new Decimal(0);
  let totFuel = new Decimal(0);
  let totToll = new Decimal(0);
  let totOther = new Decimal(0);
  let totDa = new Decimal(0);
  let totCashJama = new Decimal(0);
  let totNet = new Decimal(0);
  let totTrips = 0;

  const rows: DriverSummaryRow[] = drivers.map((d) => {
    const g = map.get(d.id);
    const opening = toDecimal(d.openingBalance.toString());
    const offAdv = toDecimal(g?._sum.offAdv?.toString());
    const custAdv = toDecimal(g?._sum.custAdv?.toString());
    const daPay = toDecimal(g?._sum.daPay?.toString());
    const fuel = toDecimal(g?._sum.fuel?.toString());
    const tollParking = toDecimal(g?._sum.tollParking?.toString());
    const other = toDecimal(g?._sum.other?.toString());
    const da = toDecimal(g?._sum.da?.toString());
    const cashJama = toDecimal(g?._sum.cashJama?.toString());
    const netBalance = calculateNetClosingBalance(opening, {
      offAdv,
      custAdv,
      daPay,
      fuel,
      tollParking,
      other,
      da,
      cashJama,
    });
    const tripCount = g?._count.id ?? 0;

    totOpening = totOpening.plus(opening);
    totOffAdv = totOffAdv.plus(offAdv);
    totCustAdv = totCustAdv.plus(custAdv);
    totDaPay = totDaPay.plus(daPay);
    totFuel = totFuel.plus(fuel);
    totToll = totToll.plus(tollParking);
    totOther = totOther.plus(other);
    totDa = totDa.plus(da);
    totCashJama = totCashJama.plus(cashJama);
    totNet = totNet.plus(netBalance);
    totTrips += tripCount;

    return {
      driverId: d.id,
      driverCode: d.driverCode,
      driverName: d.name,
      status: d.status,
      openingBal: opening.toFixed(2),
      offAdv: offAdv.toFixed(2),
      custAdv: custAdv.toFixed(2),
      daPay: daPay.toFixed(2),
      fuel: fuel.toFixed(2),
      tollParking: tollParking.toFixed(2),
      other: other.toFixed(2),
      da: da.toFixed(2),
      cashJama: cashJama.toFixed(2),
      netBalance: netBalance.toFixed(2),
      tripCount,
    };
  });

  return {
    rows,
    totals: {
      openingBal: totOpening.toFixed(2),
      offAdv: totOffAdv.toFixed(2),
      custAdv: totCustAdv.toFixed(2),
      daPay: totDaPay.toFixed(2),
      fuel: totFuel.toFixed(2),
      tollParking: totToll.toFixed(2),
      other: totOther.toFixed(2),
      da: totDa.toFixed(2),
      cashJama: totCashJama.toFixed(2),
      netBalance: totNet.toFixed(2),
      tripCount: totTrips,
    },
  };
}
