import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError, parseJsonBody } from "@/lib/api-error";
import { requireRouteRole } from "@/lib/require-role";
import { createBillSchema } from "@/lib/validators/billing";
import { recalculateBillInTx } from "@/lib/billing";

const BILL_READ_ROLES = ["ADMIN", "RECEPTION", "DOCTOR", "BILLING"] as const;
const BILL_WRITE_ROLES = ["ADMIN", "RECEPTION", "BILLING"] as const;

function generateBillNumber(): string {
    const year = new Date().getFullYear();
    const suffix = String(Math.floor(100000 + Math.random() * 900000));
    return `BILL-${year}-${suffix}`;
}

export async function GET() {
    const guard = await requireRouteRole([...BILL_READ_ROLES]);
    if (!guard.ok) return guard.response;

    try {
        const bills = await prisma.bill.findMany({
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
            orderBy: { createdAt: "desc" },
        });

        return NextResponse.json({ bills });
    } catch (err) {
        return handleApiError(err, "Failed to load bills", "GET /api/bills");
    }
}

export async function POST(req: Request) {
    const guard = await requireRouteRole([...BILL_WRITE_ROLES]);
    if (!guard.ok) return guard.response;

    try {
        const bodyResult = await parseJsonBody(req);
        if (!bodyResult.ok) return bodyResult.response;
        const parsed = createBillSchema.safeParse(bodyResult.data);

        if (!parsed.success) {
            return NextResponse.json(
                { error: "Validation failed", issues: parsed.error.flatten() },
                { status: 400 }
            );
        }

        const bill = await prisma.$transaction(async (tx) => {
            const patient = await tx.patient.findUnique({ where: { id: parsed.data.patientId } });
            if (!patient) {
                throw new Error("PATIENT_NOT_FOUND");
            }

            if (parsed.data.admissionId) {
                const admission = await tx.admission.findUnique({
                    where: { id: parsed.data.admissionId },
                    select: { id: true, patientId: true },
                });
                if (!admission || admission.patientId !== patient.id) {
                    throw new Error("INVALID_ADMISSION");
                }
            }

            const created = await tx.bill.create({
                data: {
                    billNumber: generateBillNumber(),
                    patientId: patient.id,
                    admissionId: parsed.data.admissionId ?? null,
                    discountPaise: parsed.data.discountPaise,
                },
            });

            return recalculateBillInTx(tx, created.id, {
                discountPaise: parsed.data.discountPaise,
            });
        });

        return NextResponse.json({ bill }, { status: 201 });
    } catch (err) {
        if (err instanceof Error && err.message === "PATIENT_NOT_FOUND") {
            return NextResponse.json({ error: "Selected patient does not exist" }, { status: 404 });
        }
        if (err instanceof Error && err.message === "INVALID_ADMISSION") {
            return NextResponse.json(
                { error: "Selected admission does not belong to this patient" },
                { status: 400 }
            );
        }
        return handleApiError(err, "Failed to create bill", "POST /api/bills");
    }
}
