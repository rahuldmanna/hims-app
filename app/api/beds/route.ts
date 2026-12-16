import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { handleApiError, parseJsonBody } from "@/lib/api-error";
import { requireRouteRole } from "@/lib/require-role";
import { createBedSchema } from "@/lib/validators/bed";

const BED_READ_ROLES = ["ADMIN", "RECEPTION", "DOCTOR", "BILLING"] as const;
const BED_WRITE_ROLES = ["ADMIN", "RECEPTION"] as const;

export async function GET(req: Request) {
    const guard = await requireRouteRole([...BED_READ_ROLES]);
    if (!guard.ok) return guard.response;

    try {
        const { searchParams } = new URL(req.url);
        const status = searchParams.get("status")?.trim();
        const wardId = searchParams.get("wardId")?.trim();

        const beds = await prisma.bed.findMany({
            where: {
                ...(status && status !== "ALL" ? { status: status as Prisma.EnumBedStatusFilter } : {}),
                ...(wardId && wardId !== "ALL" ? { wardId } : {}),
            },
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
            orderBy: [{ ward: { name: "asc" } }, { bedNumber: "asc" }],
        });

        return NextResponse.json({ beds });
    } catch (err) {
        return handleApiError(err, "Failed to load beds", "GET /api/beds");
    }
}

export async function POST(req: Request) {
    const guard = await requireRouteRole([...BED_WRITE_ROLES]);
    if (!guard.ok) return guard.response;

    try {
        const bodyResult = await parseJsonBody(req);
        if (!bodyResult.ok) return bodyResult.response;
        const parsed = createBedSchema.safeParse(bodyResult.data);

        if (!parsed.success) {
            return NextResponse.json(
                { error: "Validation failed", issues: parsed.error.flatten() },
                { status: 400 }
            );
        }

        const ward = await prisma.ward.findUnique({ where: { id: parsed.data.wardId } });
        if (!ward) {
            return NextResponse.json({ error: "Selected ward does not exist" }, { status: 404 });
        }

        const bed = await prisma.bed.create({
            data: {
                wardId: parsed.data.wardId,
                bedNumber: parsed.data.bedNumber,
                bedType: parsed.data.bedType,
                status: parsed.data.status,
            },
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

        return NextResponse.json({ bed }, { status: 201 });
    } catch (err) {
        if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
            return NextResponse.json(
                { error: "This bed number already exists in the selected ward" },
                { status: 409 }
            );
        }
        return handleApiError(err, "Failed to create bed", "POST /api/beds");
    }
}
