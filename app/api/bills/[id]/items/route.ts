import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError, parseJsonBody } from "@/lib/api-error";
import { requireRouteRole } from "@/lib/require-role";
import { addBillItemSchema } from "@/lib/validators/billing";
import { recalculateBillInTx } from "@/lib/billing";

const BILL_WRITE_ROLES = ["ADMIN", "RECEPTION", "BILLING"] as const;

export async function POST(
    req: Request,
    context: { params: Promise<{ id: string }> }
) {
    const guard = await requireRouteRole([...BILL_WRITE_ROLES]);
    if (!guard.ok) return guard.response;

    try {
        const { id } = await context.params;
        const bodyResult = await parseJsonBody(req);
        if (!bodyResult.ok) return bodyResult.response;
        const parsed = addBillItemSchema.safeParse(bodyResult.data);

        if (!parsed.success) {
            return NextResponse.json(
                { error: "Validation failed", issues: parsed.error.flatten() },
                { status: 400 }
            );
        }

        const lineTotalPaise = parsed.data.quantity * parsed.data.unitPricePaise;

        const updatedBill = await prisma.$transaction(async (tx) => {
            const existingBill = await tx.bill.findUnique({ where: { id }, select: { id: true } });
            if (!existingBill) {
                throw new Error("BILL_NOT_FOUND");
            }

            await tx.billItem.create({
                data: {
                    billId: existingBill.id,
                    category: parsed.data.category,
                    description: parsed.data.description,
                    quantity: parsed.data.quantity,
                    unitPricePaise: parsed.data.unitPricePaise,
                    lineTotalPaise,
                },
            });

            return recalculateBillInTx(tx, existingBill.id);
        });

        return NextResponse.json({ bill: updatedBill }, { status: 201 });
    } catch (err) {
        if (err instanceof Error && err.message === "BILL_NOT_FOUND") {
            return NextResponse.json({ error: "Bill not found" }, { status: 404 });
        }
        return handleApiError(err, "Failed to add bill item", "POST /api/bills/[id]/items");
    }
}
