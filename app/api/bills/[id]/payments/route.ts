import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRouteRole } from "@/lib/require-role";
import { recordPaymentSchema } from "@/lib/validators/billing";
import { recalculateBillInTx } from "@/lib/billing";

const PAYMENT_WRITE_ROLES = ["ADMIN", "RECEPTION", "BILLING"] as const;

export async function POST(
    req: Request,
    context: { params: Promise<{ id: string }> }
) {
    const guard = await requireRouteRole([...PAYMENT_WRITE_ROLES]);
    if (!guard.ok) return guard.response;

    try {
        const { id } = await context.params;
        const body = await req.json();
        const parsed = recordPaymentSchema.safeParse(body);

        if (!parsed.success) {
            return NextResponse.json(
                { error: "Validation failed", issues: parsed.error.flatten() },
                { status: 400 }
            );
        }

        const updatedBill = await prisma.$transaction(async (tx) => {
            const existing = await tx.bill.findUnique({
                where: { id },
                select: { id: true, balancePaise: true, totalPaise: true },
            });

            if (!existing) {
                throw new Error("BILL_NOT_FOUND");
            }

            if (existing.balancePaise <= 0) {
                throw new Error("ALREADY_PAID");
            }

            if (parsed.data.amountPaise > existing.balancePaise) {
                throw new Error("EXCEEDS_BALANCE");
            }

            await tx.payment.create({
                data: {
                    billId: existing.id,
                    amountPaise: parsed.data.amountPaise,
                    mode: parsed.data.mode,
                    reference: parsed.data.reference ?? null,
                },
            });

            return recalculateBillInTx(tx, existing.id);
        });

        return NextResponse.json({ bill: updatedBill }, { status: 201 });
    } catch (err) {
        if (err instanceof Error && err.message === "BILL_NOT_FOUND") {
            return NextResponse.json({ error: "Bill not found" }, { status: 404 });
        }
        if (err instanceof Error && err.message === "ALREADY_PAID") {
            return NextResponse.json(
                { error: "This bill already has zero outstanding balance" },
                { status: 409 }
            );
        }
        if (err instanceof Error && err.message === "EXCEEDS_BALANCE") {
            return NextResponse.json(
                { error: "Payment amount cannot exceed the remaining balance due" },
                { status: 400 }
            );
        }
        console.error("POST /api/bills/[id]/payments error:", err);
        return NextResponse.json({ error: "Failed to record payment" }, { status: 500 });
    }
}
