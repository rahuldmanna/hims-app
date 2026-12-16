import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError, parseJsonBody } from "@/lib/api-error";
import { requireRouteRole } from "@/lib/require-role";
import { createPatientSchema } from "@/lib/validators/patient";
import { generateNextUhid } from "@/lib/uhid";

const PATIENT_READ_ROLES = ["ADMIN", "RECEPTION", "DOCTOR", "BILLING"] as const;
const PATIENT_WRITE_ROLES = ["ADMIN", "RECEPTION"] as const;

export async function GET(req: Request) {
    const guard = await requireRouteRole([...PATIENT_READ_ROLES]);
    if (!guard.ok) return guard.response;

    try {
        const { searchParams } = new URL(req.url);
        const q = searchParams.get("q")?.trim() ?? "";

        const patients = await prisma.patient.findMany({
            where: q
                ? {
                    OR: [
                        { fullName: { contains: q, mode: "insensitive" } },
                        { uhid: { contains: q, mode: "insensitive" } },
                        { phone: { contains: q, mode: "insensitive" } },
                    ],
                }
                : undefined,
            orderBy: { createdAt: "desc" },
        });

        return NextResponse.json({ patients });
    } catch (err) {
        return handleApiError(err, "Failed to load patients", "GET /api/patients");
    }
}

export async function POST(req: Request) {
    const guard = await requireRouteRole([...PATIENT_WRITE_ROLES]);
    if (!guard.ok) return guard.response;

    try {
        const bodyResult = await parseJsonBody(req);
        if (!bodyResult.ok) return bodyResult.response;
        const parsed = createPatientSchema.safeParse(bodyResult.data);

        if (!parsed.success) {
            return NextResponse.json(
                { error: "Validation failed", issues: parsed.error.flatten() },
                { status: 400 }
            );
        }

        const data = parsed.data;
        const dob = data.dateOfBirth ? new Date(data.dateOfBirth) : null;
        if (dob && Number.isNaN(dob.getTime())) {
            return NextResponse.json({ error: "Invalid dateOfBirth" }, { status: 400 });
        }

        const computedAge =
            typeof data.age === "number"
                ? data.age
                : dob
                    ? Math.max(0, Math.floor((Date.now() - dob.getTime()) / (365.25 * 24 * 60 * 60 * 1000)))
                    : null;

        const patient = await prisma.$transaction(async (tx) => {
            const uhid = await generateNextUhid(tx);
            return tx.patient.create({
                data: {
                    uhid,
                    fullName: data.fullName,
                    dateOfBirth: dob,
                    age: computedAge,
                    gender: data.gender,
                    phone: data.phone,
                    email: data.email ?? null,
                    address: data.address,
                    emergencyContactName: data.emergencyContactName,
                    emergencyContactPhone: data.emergencyContactPhone,
                },
            });
        });

        return NextResponse.json({ patient }, { status: 201 });
    } catch (err) {
        return handleApiError(err, "Failed to create patient", "POST /api/patients");
    }
}
