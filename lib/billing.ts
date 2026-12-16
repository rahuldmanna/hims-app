import type { PaymentStatus } from "@prisma/client";
import type { Prisma } from "@prisma/client";

export function formatPaise(paise: number): string {
    const rupees = paise / 100;
    return new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: "INR",
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    }).format(rupees);
}

export function derivePaymentStatus(paidPaise: number, totalPaise: number): PaymentStatus {
    if (paidPaise <= 0) return "UNPAID";
    if (totalPaise > 0 && paidPaise >= totalPaise) return "PAID";
    return "PARTIALLY_PAID";
}

/**
 * Recalculates and persists Bill totals in integer paise from DB rows.
 * Configurable sample tax rate: 0% for MVP unless overridden via BILL_TAX_BPS (basis points, e.g. 500 = 5%).
 */
export async function recalculateBillInTx(
    tx: Prisma.TransactionClient,
    billId: string,
    options?: { discountPaise?: number; taxBps?: number }
) {
    const bill = await tx.bill.findUnique({
        where: { id: billId },
        include: {
            items: true,
            payments: true,
        },
    });

    if (!bill) {
        throw new Error("BILL_NOT_FOUND");
    }

    const subtotalPaise = bill.items.reduce((sum, item) => sum + item.lineTotalPaise, 0);
    const discountPaise = Math.max(
        0,
        Math.min(options?.discountPaise ?? bill.discountPaise, subtotalPaise)
    );

    const taxableBasePaise = Math.max(0, subtotalPaise - discountPaise);
    const taxBps =
        options?.taxBps ?? (Number.isFinite(Number(process.env.BILL_TAX_BPS)) ? Number(process.env.BILL_TAX_BPS) : 0);
    const taxPaise = Math.round((taxableBasePaise * Math.max(0, taxBps)) / 10000);

    const totalPaise = taxableBasePaise + taxPaise;
    const paidPaise = bill.payments.reduce((sum, p) => sum + p.amountPaise, 0);
    const balancePaise = Math.max(0, totalPaise - paidPaise);
    const paymentStatus = derivePaymentStatus(paidPaise, totalPaise);

    return tx.bill.update({
        where: { id: bill.id },
        data: {
            subtotalPaise,
            discountPaise,
            taxPaise,
            totalPaise,
            paidPaise,
            balancePaise,
            paymentStatus,
        },
        include: {
            patient: { select: { id: true, uhid: true, fullName: true, phone: true } },
            admission: {
                select: {
                    id: true,
                    status: true,
                    ward: { select: { name: true } },
                    bed: { select: { bedNumber: true } },
                },
            },
            items: { orderBy: { createdAt: "asc" } },
            payments: { orderBy: { paidAt: "desc" } },
        },
    });
}
