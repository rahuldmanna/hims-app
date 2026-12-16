import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError, parseJsonBody } from "@/lib/api-error";
import { requireRouteRole } from "@/lib/require-role";
import { updateBedStatusSchema } from "@/lib/validators/bed";

const BED_STATUS_ROLES = ["ADMIN", "RECEPTION"] as const;

export async function PATCH(
    req: Request,
    context: { params: Promise<{ id: string }> }
) {
    const guard = await requireRouteRole([...BED_STATUS_ROLES]);
    if (!guard.ok) return guard.response;

    try {
        const { id } = await context.params;
        const bodyResult = await parseJsonBody(req);
        if (!bodyResult.ok) return bodyResult.response;
        const parsed = updateBedStatusSchema.safeParse(bodyResult.data);

        if (!parsed.success) {
            return NextResponse.json(
                { error: "Invalid bed status", issues: parsed.error.flatten() },
                { status: 400 }
            );
        }

        const bed = await prisma.bed.findUnique({
            where: { id },
            include: {
                admissions: {
                    where: { status: "ADMITTED" },
                    select: { id: true },
                    take: 1,
                },
            },
        });

        if (!bed) {
            return NextResponse.json({ error: "Bed not found" }, { status: 404 });
        }

        if (bed.admissions.length > 0 && parsed.data.status !== "OCCUPIED") {
            return NextResponse.json(
                {
                    error:
                        "This bed has an active admitted patient. Complete patient discharge to release the bed.",
                },
                { status: 409 }
            );
        }

        if (bed.admissions.length === 0 && parsed.data.status === "OCCUPIED") {
            return NextResponse.json(
                {
                    error:
                        "Beds can only be marked Occupied through an IPD patient admission.",
                },
                { status: 409 }
            );
        }

        const updated = await prisma.bed.update({
            where: { id },
            data: { status: parsed.data.status },
            include: {
                ward: { select: { id: true, name: true, floor: true, wardType: true } },
                admissions: {
                    where: { status: "ADMITTED" },
                    select: {
                        id: true,
                        patient: { select: { uhid: true, fullName: true } },
                    },
                    take: 1,
                },
            },
        });

        return NextResponse.json({ bed: updated });
    } catch (err) {
        return handleApiError(err, "Failed to update bed status", "PATCH /api/beds/[id]/status");
    }
}
