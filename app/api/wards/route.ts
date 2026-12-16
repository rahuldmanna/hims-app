import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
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
        console.error("GET /api/wards error:", err);
        return NextResponse.json({ error: "Failed to load wards" }, { status: 500 });
    }
}

export async function POST(req: Request) {
    const guard = await requireRouteRole([...WARD_WRITE_ROLES]);
    if (!guard.ok) return guard.response;

    try {
        const body = await req.json();
        const parsed = createWardSchema.safeParse(body);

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
        console.error("POST /api/wards error:", err);
        return NextResponse.json({ error: "Failed to create ward" }, { status: 500 });
    }
}
