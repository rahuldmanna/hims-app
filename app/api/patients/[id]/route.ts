import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireRouteRole } from "@/lib/require-role";
import { updatePatientSchema } from "@/lib/validators/patient";

const PATIENT_READ_ROLES = ["ADMIN", "RECEPTION", "DOCTOR", "BILLING"] as const;
const PATIENT_WRITE_ROLES = ["ADMIN", "RECEPTION"] as const;

export async function GET(
    _req: Request,
    context: { params: Promise<{ id: string }> }
) {
    const guard = await requireRouteRole([...PATIENT_READ_ROLES]);
    if (!guard.ok) return guard.response;

    const { id } = await context.params;
    const patient = await prisma.patient.findUnique({ where: { id } });

    if (!patient) {
        return NextResponse.json({ error: "Patient not found" }, { status: 404 });
    }

    return NextResponse.json({ patient });
}

export async function PATCH(
    req: Request,
    context: { params: Promise<{ id: string }> }
) {
    const guard = await requireRouteRole([...PATIENT_WRITE_ROLES]);
    if (!guard.ok) return guard.response;

    try {
        const { id } = await context.params;
        const body = await req.json();
        const parsed = updatePatientSchema.safeParse(body);

        if (!parsed.success) {
            return NextResponse.json(
                { error: "Validation failed", issues: parsed.error.flatten() },
                { status: 400 }
            );
        }

        const data = parsed.data;
        const updatePayload: Prisma.PatientUpdateInput = {};

        if (data.fullName !== undefined) updatePayload.fullName = data.fullName;
        if (data.gender !== undefined) updatePayload.gender = data.gender;
        if (data.phone !== undefined) updatePayload.phone = data.phone;
        if (data.email !== undefined) updatePayload.email = data.email;
        if (data.address !== undefined) updatePayload.address = data.address;
        if (data.emergencyContactName !== undefined) {
            updatePayload.emergencyContactName = data.emergencyContactName;
        }
        if (data.emergencyContactPhone !== undefined) {
            updatePayload.emergencyContactPhone = data.emergencyContactPhone;
        }
        if (data.age !== undefined) updatePayload.age = data.age;
        if (data.dateOfBirth !== undefined) {
            if (data.dateOfBirth === null) {
                updatePayload.dateOfBirth = null;
            } else {
                const parsedDob = new Date(data.dateOfBirth);
                if (Number.isNaN(parsedDob.getTime())) {
                    return NextResponse.json({ error: "Invalid dateOfBirth" }, { status: 400 });
                }
                updatePayload.dateOfBirth = parsedDob;
            }
        }

        const patient = await prisma.patient.update({
            where: { id },
            data: updatePayload,
        });

        return NextResponse.json({ patient });
    } catch (err) {
        if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2025") {
            return NextResponse.json({ error: "Patient not found" }, { status: 404 });
        }
        console.error("PATCH /api/patients/[id] error:", err);
        return NextResponse.json({ error: "Failed to update patient" }, { status: 500 });
    }
}

export async function DELETE(
    _req: Request,
    context: { params: Promise<{ id: string }> }
) {
    const guard = await requireRouteRole(["ADMIN"]);
    if (!guard.ok) return guard.response;

    try {
        const { id } = await context.params;
        await prisma.patient.delete({ where: { id } });
        return NextResponse.json({ deleted: true });
    } catch (err) {
        if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2025") {
            return NextResponse.json({ error: "Patient not found" }, { status: 404 });
        }
        if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2003") {
            return NextResponse.json(
                { error: "Cannot delete patient with linked clinical or billing records" },
                { status: 409 }
            );
        }
        console.error("DELETE /api/patients/[id] error:", err);
        return NextResponse.json({ error: "Failed to delete patient" }, { status: 500 });
    }
}
