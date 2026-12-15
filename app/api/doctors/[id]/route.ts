import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireRouteRole } from "@/lib/require-role";
import { updateDoctorSchema } from "@/lib/validators/doctor";

const DOCTOR_WRITE_ROLES = ["ADMIN", "RECEPTION"] as const;

export async function PATCH(
    req: Request,
    context: { params: Promise<{ id: string }> }
) {
    const guard = await requireRouteRole([...DOCTOR_WRITE_ROLES]);
    if (!guard.ok) return guard.response;

    try {
        const { id } = await context.params;
        const body = await req.json();
        const parsed = updateDoctorSchema.safeParse(body);

        if (!parsed.success) {
            return NextResponse.json(
                { error: "Validation failed", issues: parsed.error.flatten() },
                { status: 400 }
            );
        }

        const updateData: Prisma.DoctorUpdateInput = {};
        if (parsed.data.name !== undefined) updateData.name = parsed.data.name;
        if (parsed.data.department !== undefined) updateData.department = parsed.data.department;
        if (parsed.data.speciality !== undefined) updateData.speciality = parsed.data.speciality;
        if (parsed.data.availability !== undefined) {
            updateData.availability = parsed.data.availability;
        }
        if (parsed.data.active !== undefined) updateData.active = parsed.data.active;

        const doctor = await prisma.doctor.update({
            where: { id },
            data: updateData,
        });

        return NextResponse.json({ doctor });
    } catch (err) {
        if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2025") {
            return NextResponse.json({ error: "Doctor not found" }, { status: 404 });
        }
        console.error("PATCH /api/doctors/[id] error:", err);
        return NextResponse.json({ error: "Failed to update doctor" }, { status: 500 });
    }
}
