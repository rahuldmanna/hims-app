import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError, parseJsonBody } from "@/lib/api-error";
import { requireRouteRole } from "@/lib/require-role";
import { createDischargeSchema } from "@/lib/validators/discharge";
import { formatPaise } from "@/lib/billing";

const DISCHARGE_READ_ROLES = ["ADMIN", "RECEPTION", "DOCTOR", "BILLING"] as const;
const DISCHARGE_WRITE_ROLES = ["ADMIN", "RECEPTION", "DOCTOR"] as const;

class DischargeError extends Error {
    statusCode: number;

    constructor(message: string, statusCode: number) {
        super(message);
        this.name = "DischargeError";
        this.statusCode = statusCode;
    }
}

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
        return handleApiError(err, "Failed to load discharge records", "GET /api/discharge");
    }
}

export async function POST(req: Request) {
    const guard = await requireRouteRole([...DISCHARGE_WRITE_ROLES]);
    if (!guard.ok) return guard.response;

    try {
        const bodyResult = await parseJsonBody(req);
        if (!bodyResult.ok) return bodyResult.response;
        const parsed = createDischargeSchema.safeParse(bodyResult.data);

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

        const discharge = await prisma.$transaction(async (tx) => {
            const admission = await tx.admission.findUnique({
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
                throw new DischargeError("Admission record not found", 404);
            }

            if (admission.status !== "ADMITTED" || admission.discharge) {
                throw new DischargeError("This admission has already been discharged", 409);
            }

            const outstandingBalancePaise = admission.patient.bills.reduce(
                (sum, bill) => sum + bill.balancePaise,
                0
            );

            let appliedOverrideReason: string | null = null;
            let overriddenByUserId: string | null = null;

            if (outstandingBalancePaise > 0) {
                if (!parsed.data.adminOverride) {
                    throw new DischargeError(
                        `Discharge blocked: outstanding balance of ${formatPaise(
                            outstandingBalancePaise
                        )} must be settled before discharge.`,
                        409
                    );
                }

                if (guard.session.role !== "ADMIN") {
                    throw new DischargeError(
                        "Forbidden: only an ADMIN can override an unpaid balance at discharge",
                        403
                    );
                }

                if (!parsed.data.overrideReason || parsed.data.overrideReason.length < 5) {
                    throw new DischargeError(
                        "An override reason (at least 5 characters) is required for Admin discharge override",
                        400
                    );
                }

                appliedOverrideReason = parsed.data.overrideReason;
                overriddenByUserId = guard.session.userId;
            }

            const updatedAdmission = await tx.admission.updateMany({
                where: {
                    id: admission.id,
                    status: "ADMITTED",
                },
                data: {
                    status: "DISCHARGED",
                    dischargedAt: dischargeAt,
                },
            });

            if (updatedAdmission.count === 0) {
                throw new DischargeError("Admission state changed concurrently; discharge aborted", 409);
            }

            const releasedBed = await tx.bed.updateMany({
                where: {
                    id: admission.bedId,
                    status: "OCCUPIED",
                },
                data: {
                    status: "AVAILABLE",
                },
            });

            if (releasedBed.count === 0) {
                throw new DischargeError("Bed state could not be released atomically; rolling back", 409);
            }

            const createdDischarge = await tx.discharge.create({
                data: {
                    admissionId: admission.id,
                    dischargeAt,
                    diagnosis: parsed.data.diagnosis,
                    summary: parsed.data.summary,
                    advice: parsed.data.advice,
                    followUp: parsed.data.followUp ?? null,
                    finalStatus: appliedOverrideReason ? "COMPLETED_WITH_OVERRIDE" : "COMPLETED",
                    overriddenByUserId,
                    overrideReason: appliedOverrideReason,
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
            });

            if (appliedOverrideReason) {
                await tx.auditLog.create({
                    data: {
                        actorId: guard.session.userId,
                        actorEmail: guard.session.email,
                        actorRole: guard.session.role,
                        action: "DISCHARGE_BALANCE_OVERRIDE",
                        entityType: "Admission",
                        entityId: admission.id,
                        reason: appliedOverrideReason,
                        metadata: JSON.stringify({
                            dischargeId: createdDischarge.id,
                            patientId: admission.patientId,
                            uhid: admission.patient.uhid,
                            outstandingBalancePaise,
                            bedId: admission.bedId,
                            bedNumber: admission.bed.bedNumber,
                        }),
                    },
                });
            }

            return createdDischarge;
        });

        return NextResponse.json({ discharge }, { status: 201 });
    } catch (err) {
        if (err instanceof DischargeError) {
            return NextResponse.json({ error: err.message }, { status: err.statusCode });
        }
        return handleApiError(err, "Failed to complete discharge", "POST /api/discharge");
    }
}
