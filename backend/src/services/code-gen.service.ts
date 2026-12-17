import type { Prisma } from "@prisma/client";

export async function generateNextDriverCode(tx: Prisma.TransactionClient): Promise<string> {
  const count = await tx.driver.count();
  let seq = count + 1;
  while (true) {
    const code = `DRV-${String(seq).padStart(3, "0")}`;
    const exists = await tx.driver.findUnique({ where: { driverCode: code }, select: { id: true } });
    if (!exists) return code;
    seq++;
  }
}

export async function generateNextVehicleCode(tx: Prisma.TransactionClient): Promise<string> {
  const count = await tx.vehicle.count();
  let seq = count + 1;
  while (true) {
    const code = `VEH-${String(seq).padStart(3, "0")}`;
    const exists = await tx.vehicle.findUnique({ where: { vehicleCode: code }, select: { id: true } });
    if (!exists) return code;
    seq++;
  }
}

export async function generateNextEntryCode(tx: Prisma.TransactionClient): Promise<string> {
  const count = await tx.tripEntry.count();
  let seq = count + 1;
  while (true) {
    const code = `ENT-${String(seq).padStart(5, "0")}`;
    const exists = await tx.tripEntry.findUnique({ where: { entryCode: code }, select: { id: true } });
    if (!exists) return code;
    seq++;
  }
}
