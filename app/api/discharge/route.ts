import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireRouteRole } from "@/lib/require-role";
import { createDischargeSchema } from "@/lib/validators/discharge";
import { formatPaise } from "@/lib/billing";

const DISCHARGE_READ_ROLES = ["ADMIN", "RECEPTION", "DOCTOR", "BILLING"] as const;
const DISCHARGE_WRITE_ROLES = ["ADMIN", "RECEPTION", "DOCTOR"] as const;

export async function GET() {
    const guard = await requireRouteRole([...DISCHARGE_READ_ROLES]);
    if (!guard.ok) return guard.response;

    try {
        const discharges = await prisma.discharge.findMany({
            include: {
                admission: {
                    include: {
                        patient: { select: { id: true, uhid: true, fullName: true, phone: true } },
                        doctor: { select: { id: true, name: true, department: true } },
                        ward: { select: { id: true, name: true } },
                        bed: { select: { id: true, bedNumber: true } },
                        bills: {
                            select: {
                                id: true,
                                billNumber: true,
                                totalPaise: true,
                                paidPaise: true,
                                balancePaise: true,
                                paymentStatus: true,
                            },
                        },
                    },
                },
            },
            orderBy: { dischargeAt: "desc" },
        });

        return NextResponse.json({ discharges });
    } catch (err) {
        console.error("GET /api/discharge error:", err);
        return NextResponse.json({ error: "Failed to load discharge records" }, { status: 500 });
    }
}

export async function POST(req: Request) {
    const guard = await requireRouteRole([...DISCHARGE_WRITE_ROLES]);
    if (!guard.ok) return guard.response;

    try {
        const body = await req.json();
        const parsed = createDischargeSchema.safeParse(body);

        if (!parsed.success) {
            return NextResponse.json(
                { error: "Validation failed", issues: parsed.error.flatten() },
                { status: 400 }
            );
        }

        const dischargeAt = parsed.data.dischargeAt ? new Date(parsed.data.dischargeAt) : new Date();
        if (Number.isNaN(dischargeAt.getTime())) {
            return NextResponse.json({ error: "Invalid discharge date and time" }, { status: 400 });
        }

        const admission = await prisma.admission.findUnique({
            where: { id: parsed.data.admissionId },
            include: {
                patient: {
                    include: {
                        bills: {
                            where: {
                                OR: [{ admissionId: parsed.data.admissionId }, { admissionId: null }],
                            },
                        },
                    },
                },
                ward: true,
                bed: true,
                discharge: true,
            },
        });

        if (!admission) {
            return NextResponse.json({ error: "Admission record not found" }, { status: 404 });
        }

        if (admission.status !== "ADMITTED" || admission.discharge) {
            return NextResponse.json(
                { error: "This admission has already been discharged" },
                { status: 409 }
            );
        }

        const outstandingBalancePaise = admission.patient.bills.reduce(
            (sum, bill) => sum + bill.balancePaise,
            0
        );

        if (outstandingBalancePaise > 0) {
            return NextResponse.json(
                {
                    error: `Discharge blocked: outstanding balance of ${formatPaise(
                        outstandingBalancePaise
                    )} must be settled before discharge.`,
                    outstandingBalancePaise,
                },
                { status: 409 }
            );
        }

        const [discharge] = await prisma.$transaction([
            prisma.discharge.create({
                data: {
                    admissionId: admission.id,
                    dischargeAt,
                    diagnosis: parsed.data.diagnosis,
                    summary: parsed.data.summary,
                    advice: parsed.data.advice,
                    followUp: parsed.data.followUp ?? null,
                    finalStatus: "COMPLETED",
                },
                include: {
                    admission: {
                        include: {
                            patient: { select: { id: true, uhid: true, fullName: true, phone: true } },
                            doctor: { select: { id: true, name: true, department: true } },
                            ward: { select: { id: true, name: true } },
                            bed: { select: { id: true, bedNumber: true } },
                            bills: {
                                select: {
                                    id: true,
                                    billNumber: true,
                                    totalPaise: true,
                                    paidPaise: true,
                                    balancePaise: true,
                                    paymentStatus: true,
                                },
                            },
                        },
                    },
                },
            }),
            prisma.admission.update({
                where: { id: admission.id },
                data: {
                    status: "DISCHARGED",
                    dischargedAt: dischargeAt,
                },
            }),
            prisma.bed.update({
                where: { id: admission.bedId },
                data: { status: "AVAILABLE" },
            }),
        ]);

        return NextResponse.json({ discharge }, { status: 201 });
    } catch (err) {
        console.error("POST /api/discharge error:", err);
        return NextResponse.json({ error: "Failed to complete discharge" }, { status: 500 });
    }
}
