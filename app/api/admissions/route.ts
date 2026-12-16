import { NextResponse } from "next/server";
import type { AdmissionStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { handleApiError, parseJsonBody } from "@/lib/api-error";
import { requireRouteRole } from "@/lib/require-role";
import { createAdmissionSchema } from "@/lib/validators/admission";

const ADMISSION_READ_ROLES = ["ADMIN", "RECEPTION", "DOCTOR", "BILLING"] as const;
const ADMISSION_WRITE_ROLES = ["ADMIN", "RECEPTION", "DOCTOR"] as const;

class AdmissionConflictError extends Error {
    statusCode: number;

    constructor(message: string, statusCode = 409) {
        super(message);
        this.name = "AdmissionConflictError";
        this.statusCode = statusCode;
    }
}

class AdmissionNotFoundError extends Error {
    constructor(message: string) {
        super(message);
        this.name = "AdmissionNotFoundError";
    }
}

export async function GET(req: Request) {
    const guard = await requireRouteRole([...ADMISSION_READ_ROLES]);
    if (!guard.ok) return guard.response;

    try {
        const { searchParams } = new URL(req.url);
        const status = searchParams.get("status")?.trim();

        const admissions = await prisma.admission.findMany({
            where:
                status && (status === "ADMITTED" || status === "DISCHARGED")
                    ? { status: status as AdmissionStatus }
                    : undefined,
            include: {
                patient: {
                    select: { id: true, uhid: true, fullName: true, phone: true, gender: true, age: true },
                },
                doctor: {
                    select: { id: true, name: true, department: true, speciality: true },
                },
                ward: {
                    select: { id: true, name: true, floor: true, wardType: true },
                },
                bed: {
                    select: { id: true, bedNumber: true, bedType: true, status: true },
                },
            },
            orderBy: [{ status: "asc" }, { admittedAt: "desc" }],
        });

        return NextResponse.json({ admissions });
    } catch (err) {
        return handleApiError(err, "Failed to load admissions", "GET /api/admissions");
    }
}

export async function POST(req: Request) {
    const guard = await requireRouteRole([...ADMISSION_WRITE_ROLES]);
    if (!guard.ok) return guard.response;

    try {
        const bodyResult = await parseJsonBody(req);
        if (!bodyResult.ok) return bodyResult.response;
        const parsed = createAdmissionSchema.safeParse(bodyResult.data);

        if (!parsed.success) {
            return NextResponse.json(
                { error: "Validation failed", issues: parsed.error.flatten() },
                { status: 400 }
            );
        }

        const admittedAt = parsed.data.admittedAt ? new Date(parsed.data.admittedAt) : new Date();
        if (Number.isNaN(admittedAt.getTime())) {
            return NextResponse.json({ error: "Invalid admission date and time" }, { status: 400 });
        }

        const admission = await prisma.$transaction(async (tx) => {
            const [patient, doctor, bed] = await Promise.all([
                tx.patient.findUnique({ where: { id: parsed.data.patientId } }),
                tx.doctor.findUnique({ where: { id: parsed.data.doctorId } }),
                tx.bed.findUnique({
                    where: { id: parsed.data.bedId },
                    include: { ward: true },
                }),
            ]);

            if (!patient) {
                throw new AdmissionNotFoundError("Selected patient does not exist");
            }

            if (!doctor || !doctor.active) {
                throw new AdmissionNotFoundError("Selected attending doctor is unavailable");
            }

            if (!bed) {
                throw new AdmissionNotFoundError("Selected bed does not exist");
            }

            const existingActiveAdmission = await tx.admission.findFirst({
                where: { patientId: patient.id, status: "ADMITTED" },
                select: { id: true },
            });

            if (existingActiveAdmission) {
                throw new AdmissionConflictError(
                    "Patient is already admitted. Discharge the active admission first.",
                    409
                );
            }

            // Conditional atomic update: only succeeds if the bed is still AVAILABLE
            const claimedBed = await tx.bed.updateMany({
                where: {
                    id: bed.id,
                    status: "AVAILABLE",
                },
                data: {
                    status: "OCCUPIED",
                },
            });

            if (claimedBed.count === 0) {
                throw new AdmissionConflictError(
                    `Bed ${bed.bedNumber} is no longer available and could not be allocated.`,
                    409
                );
            }

            return tx.admission.create({
                data: {
                    patientId: patient.id,
                    doctorId: doctor.id,
                    wardId: bed.wardId,
                    bedId: bed.id,
                    department: parsed.data.department,
                    reason: parsed.data.reason,
                    status: "ADMITTED",
                    admittedAt,
                },
                include: {
                    patient: {
                        select: { id: true, uhid: true, fullName: true, phone: true, gender: true, age: true },
                    },
                    doctor: {
                        select: { id: true, name: true, department: true, speciality: true },
                    },
                    ward: {
                        select: { id: true, name: true, floor: true, wardType: true },
                    },
                    bed: {
                        select: { id: true, bedNumber: true, bedType: true, status: true },
                    },
                },
            });
        });

        return NextResponse.json({ admission }, { status: 201 });
    } catch (err) {
        if (err instanceof AdmissionNotFoundError) {
            return NextResponse.json({ error: err.message }, { status: 404 });
        }
        if (err instanceof AdmissionConflictError) {
            return NextResponse.json({ error: err.message }, { status: err.statusCode });
        }
        return handleApiError(err, "Failed to create IPD admission", "POST /api/admissions");
    }
}
