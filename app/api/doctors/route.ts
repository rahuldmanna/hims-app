import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireRouteRole } from "@/lib/require-role";
import { createDoctorSchema } from "@/lib/validators/doctor";

const DOCTOR_READ_ROLES = ["ADMIN", "RECEPTION", "DOCTOR", "BILLING"] as const;
const DOCTOR_WRITE_ROLES = ["ADMIN", "RECEPTION"] as const;

export async function GET(req: Request) {
    const guard = await requireRouteRole([...DOCTOR_READ_ROLES]);
    if (!guard.ok) return guard.response;

    try {
        const { searchParams } = new URL(req.url);
        const q = searchParams.get("q")?.trim() ?? "";
        const department = searchParams.get("department")?.trim() ?? "";

        const where: Prisma.DoctorWhereInput = {};

        if (department && department !== "ALL") {
            where.department = { equals: department, mode: "insensitive" };
        }

        if (q) {
            where.OR = [
                { name: { contains: q, mode: "insensitive" } },
                { department: { contains: q, mode: "insensitive" } },
                { speciality: { contains: q, mode: "insensitive" } },
                { availability: { contains: q, mode: "insensitive" } },
            ];
        }

        const doctors = await prisma.doctor.findMany({
            where,
            orderBy: [{ active: "desc" }, { name: "asc" }],
        });

        return NextResponse.json({ doctors });
    } catch (err) {
        console.error("GET /api/doctors error:", err);
        return NextResponse.json({ error: "Failed to load doctors" }, { status: 500 });
    }
}

export async function POST(req: Request) {
    const guard = await requireRouteRole([...DOCTOR_WRITE_ROLES]);
    if (!guard.ok) return guard.response;

    try {
        const body = await req.json();
        const parsed = createDoctorSchema.safeParse(body);

        if (!parsed.success) {
            return NextResponse.json(
                { error: "Validation failed", issues: parsed.error.flatten() },
                { status: 400 }
            );
        }

        const doctor = await prisma.doctor.create({
            data: {
                name: parsed.data.name,
                department: parsed.data.department,
                speciality: parsed.data.speciality,
                availability: parsed.data.availability,
                active: parsed.data.active,
            },
        });

        return NextResponse.json({ doctor }, { status: 201 });
    } catch (err) {
        console.error("POST /api/doctors error:", err);
        return NextResponse.json({ error: "Failed to create doctor profile" }, { status: 500 });
    }
}
