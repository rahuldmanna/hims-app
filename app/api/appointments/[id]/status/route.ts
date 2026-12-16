import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError, parseJsonBody } from "@/lib/api-error";
import { requireRouteRole } from "@/lib/require-role";
import {
    canTransitionAppointmentStatus,
    updateAppointmentStatusSchema,
} from "@/lib/validators/appointment";

const STATUS_UPDATE_ROLES = ["ADMIN", "RECEPTION", "DOCTOR"] as const;

export async function PATCH(
    req: Request,
    context: { params: Promise<{ id: string }> }
) {
    const guard = await requireRouteRole([...STATUS_UPDATE_ROLES]);
    if (!guard.ok) return guard.response;

    try {
        const { id } = await context.params;
        const bodyResult = await parseJsonBody(req);
        if (!bodyResult.ok) return bodyResult.response;
        const parsed = updateAppointmentStatusSchema.safeParse(bodyResult.data);

        if (!parsed.success) {
            return NextResponse.json(
                { error: "Invalid status value", issues: parsed.error.flatten() },
                { status: 400 }
            );
        }

        const existing = await prisma.appointment.findUnique({
            where: { id },
            select: { id: true, status: true },
        });

        if (!existing) {
            return NextResponse.json({ error: "Appointment not found" }, { status: 404 });
        }

        if (!canTransitionAppointmentStatus(existing.status, parsed.data.status)) {
            return NextResponse.json(
                {
                    error: `Cannot change appointment status from ${existing.status} to ${parsed.data.status}`,
                },
                { status: 409 }
            );
        }

        const updated = await prisma.appointment.update({
            where: { id },
            data: { status: parsed.data.status },
            include: {
                patient: {
                    select: {
                        id: true,
                        uhid: true,
                        fullName: true,
                        phone: true,
                    },
                },
                doctor: {
                    select: {
                        id: true,
                        name: true,
                        department: true,
                        speciality: true,
                    },
                },
            },
        });

        return NextResponse.json({ appointment: updated });
    } catch (err) {
        return handleApiError(
            err,
            "Failed to update appointment status",
            "PATCH /api/appointments/[id]/status"
        );
    }
}
