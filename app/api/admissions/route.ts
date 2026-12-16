import { NextResponse } from "next/server";
import type { AdmissionStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireRouteRole } from "@/lib/require-role";
import { createAdmissionSchema } from "@/lib/validators/admission";

const ADMISSION_READ_ROLES = ["ADMIN", "RECEPTION", "DOCTOR", "BILLING"] as const;
const ADMISSION_WRITE_ROLES = ["ADMIN", "RECEPTION", "DOCTOR"] as const;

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
        console.error("GET /api/admissions error:", err);
        return NextResponse.json({ error: "Failed to load admissions" }, { status: 500 });
    }
}

export async function POST(req: Request) {
    const guard = await requireRouteRole([...ADMISSION_WRITE_ROLES]);
    if (!guard.ok) return guard.response;

    try {
        const body = await req.json();
        const parsed = createAdmissionSchema.safeParse(body);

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

        const [patient, doctor, activeAdmission, bed] = await Promise.all([
            prisma.patient.findUnique({ where: { id: parsed.data.patientId } }),
            prisma.doctor.findUnique({ where: { id: parsed.data.doctorId } }),
            prisma.admission.findFirst({
                where: { patientId: parsed.data.patientId, status: "ADMITTED" },
                select: { id: true },
            }),
            prisma.bed.findUnique({
                where: { id: parsed.data.bedId },
                include: { ward: true },
            }),
        ]);

        if (!patient) {
            return NextResponse.json({ error: "Selected patient does not exist" }, { status: 404 });
        }

        if (!doctor || !doctor.active) {
            return NextResponse.json(
                { error: "Selected attending doctor is unavailable" },
                { status: 404 }
            );
        }

        if (activeAdmission) {
            return NextResponse.json(
                { error: "Patient is already admitted. Discharge the active admission first." },
                { status: 409 }
            );
        }

        if (!bed) {
            return NextResponse.json({ error: "Selected bed does not exist" }, { status: 404 });
        }

        if (bed.status !== "AVAILABLE") {
            return NextResponse.json(
                { error: `Bed ${bed.bedNumber} is currently ${bed.status} and cannot be allocated` },
                { status: 409 }
            );
        }

        const [admission] = await prisma.$transaction([
            prisma.admission.create({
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
            }),
            prisma.bed.update({
                where: { id: bed.id },
                data: { status: "OCCUPIED" },
            }),
        ]);

        return NextResponse.json({ admission }, { status: 201 });
    } catch (err) {
        console.error("POST /api/admissions error:", err);
        return NextResponse.json({ error: "Failed to create IPD admission" }, { status: 500 });
    }
}
