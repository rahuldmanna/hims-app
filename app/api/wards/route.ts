import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { handleApiError, parseJsonBody } from "@/lib/api-error";
import { requireRouteRole } from "@/lib/require-role";
import { createWardSchema } from "@/lib/validators/bed";

const WARD_READ_ROLES = ["ADMIN", "RECEPTION", "DOCTOR", "BILLING"] as const;
const WARD_WRITE_ROLES = ["ADMIN"] as const;

export async function GET() {
    const guard = await requireRouteRole([...WARD_READ_ROLES]);
    if (!guard.ok) return guard.response;

    try {
        const wards = await prisma.ward.findMany({
            include: {
                beds: {
                    orderBy: { bedNumber: "asc" },
                },
            },
            orderBy: { name: "asc" },
        });

        return NextResponse.json({ wards });
    } catch (err) {
        return handleApiError(err, "Failed to load wards", "GET /api/wards");
    }
}

export async function POST(req: Request) {
    const guard = await requireRouteRole([...WARD_WRITE_ROLES]);
    if (!guard.ok) return guard.response;

    try {
        const bodyResult = await parseJsonBody(req);
        if (!bodyResult.ok) return bodyResult.response;
        const parsed = createWardSchema.safeParse(bodyResult.data);

        if (!parsed.success) {
            return NextResponse.json(
                { error: "Validation failed", issues: parsed.error.flatten() },
                { status: 400 }
            );
        }

        const ward = await prisma.ward.create({
            data: {
                name: parsed.data.name,
                floor: parsed.data.floor ?? null,
                wardType: parsed.data.wardType,
            },
            include: { beds: true },
        });

        return NextResponse.json({ ward }, { status: 201 });
    } catch (err) {
        if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
            return NextResponse.json({ error: "A ward with this name already exists" }, { status: 409 });
        }
        return handleApiError(err, "Failed to create ward", "POST /api/wards");
    }
}
