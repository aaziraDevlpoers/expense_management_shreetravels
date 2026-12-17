import Decimal from "decimal.js";
import type { Prisma } from "@prisma/client";
import { createFinanceHelpers } from "../../../shared/utils/finance";

export const {
  calculateNetClosingBalance,
  calculateTripBalance,
  formatINR,
  toDecimal,
} = createFinanceHelpers(Decimal);

/**
 * Serializes concurrent writes per driver using SELECT ... FOR UPDATE on the Driver row,
 * then recalculates tripBalance and cumulative runningBalance in chronological order
 * (date ASC, createdAt ASC, id ASC).
 */
export async function recalculateDriverLedger(
  tx: Prisma.TransactionClient,
  driverId: string
): Promise<Decimal> {
  const lockedDrivers = await tx.$queryRaw<Array<{ id: string; openingBalance: Prisma.Decimal }>>`
    SELECT id, "openingBalance"
    FROM "Driver"
    WHERE id = ${driverId}
    FOR UPDATE
  `;

  if (lockedDrivers.length === 0) {
    throw new Error(`Driver not found: ${driverId}`);
  }

  let runningBalance = toDecimal(lockedDrivers[0].openingBalance);

  const entries = await tx.tripEntry.findMany({
    where: { driverId },
    orderBy: [{ date: "asc" }, { createdAt: "asc" }, { id: "asc" }],
    select: {
      id: true,
      offAdv: true,
      custAdv: true,
      daPay: true,
      fuel: true,
      tollParking: true,
      other: true,
      da: true,
      cashJama: true,
      tripBalance: true,
      runningBalance: true,
    },
  });

  for (const entry of entries) {
    const tripBal = calculateTripBalance({
      offAdv: entry.offAdv.toString(),
      custAdv: entry.custAdv.toString(),
      daPay: entry.daPay.toString(),
      fuel: entry.fuel.toString(),
      tollParking: entry.tollParking.toString(),
      other: entry.other.toString(),
      da: entry.da.toString(),
      cashJama: entry.cashJama.toString(),
    });

    runningBalance = runningBalance.plus(tripBal).toDecimalPlaces(2, Decimal.ROUND_HALF_UP);

    const existingTripBal = toDecimal(entry.tripBalance.toString());
    const existingRunningBal = toDecimal(entry.runningBalance.toString());

    if (!tripBal.equals(existingTripBal) || !runningBalance.equals(existingRunningBal)) {
      await tx.tripEntry.update({
        where: { id: entry.id },
        data: {
          tripBalance: tripBal.toFixed(2),
          runningBalance: runningBalance.toFixed(2),
        },
      });
    }
  }

  return runningBalance;
}
