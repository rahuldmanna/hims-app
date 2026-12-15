import type { Prisma } from "@prisma/client";

export async function generateNextUhid(
    tx: Prisma.TransactionClient,
    year = new Date().getFullYear()
): Promise<string> {
    const counter = await tx.uhidCounter.upsert({
        where: { year },
        update: {
            lastValue: { increment: 1 },
        },
        create: {
            year,
            lastValue: 1,
        },
    });

    const paddedSequence = String(counter.lastValue).padStart(6, "0");
    return `UHID-${year}-${paddedSequence}`;
}
