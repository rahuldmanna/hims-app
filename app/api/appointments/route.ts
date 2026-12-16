import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError, parseJsonBody } from "@/lib/api-error";
import { requireRouteRole } from "@/lib/require-role";
import { createAppointmentSchema } from "@/lib/validators/appointment";

const APPOINTMENT_READ_ROLES = ["ADMIN", "RECEPTION", "DOCTOR", "BILLING"] as const;
const APPOINTMENT_WRITE_ROLES = ["ADMIN", "RECEPTION"] as const;

export async function GET() {
    const guard = await requireRouteRole([...APPOINTMENT_READ_ROLES]);
    if (!guard.ok) return guard.response;

    try {
        const appointments = await prisma.appointment.findMany({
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
            orderBy: { dateTime: "asc" },
        });

        return NextResponse.json({ appointments });
    } catch (err) {
        return handleApiError(err, "Failed to load appointments", "GET /api/appointments");
    }
}

export async function POST(req: Request) {
    const guard = await requireRouteRole([...APPOINTMENT_WRITE_ROLES]);
    if (!guard.ok) return guard.response;

    try {
        const bodyResult = await parseJsonBody(req);
        if (!bodyResult.ok) return bodyResult.response;
        const parsed = createAppointmentSchema.safeParse(bodyResult.data);

        if (!parsed.success) {
            return NextResponse.json(
                { error: "Validation failed", issues: parsed.error.flatten() },
                { status: 400 }
            );
        }

        const slotDate = new Date(parsed.data.dateTime);
        if (Number.isNaN(slotDate.getTime())) {
            return NextResponse.json({ error: "Invalid appointment date and time" }, { status: 400 });
        }

        const result = await prisma.$transaction(async (tx) => {
            const [patient, doctor] = await Promise.all([
                tx.patient.findUnique({ where: { id: parsed.data.patientId } }),
                tx.doctor.findUnique({ where: { id: parsed.data.doctorId } }),
            ]);

            if (!patient) {
                return { kind: "NOT_FOUND" as const, message: "Selected patient does not exist" };
            }

            if (!doctor || !doctor.active) {
                return {
                    kind: "NOT_FOUND" as const,
                    message: "Selected doctor does not exist or is inactive",
                };
            }

            const conflict = await tx.appointment.findFirst({
                where: {
                    doctorId: doctor.id,
                    dateTime: slotDate,
                    status: { not: "CANCELLED" },
                },
                select: { id: true },
            });

            if (conflict) {
                return {
                    kind: "CONFLICT" as const,
                    message: "This doctor already has an active appointment at the selected date and time slot",
                };
            }

            const created = await tx.appointment.create({
                data: {
                    patientId: patient.id,
                    doctorId: doctor.id,
                    department: parsed.data.department,
                    dateTime: slotDate,
                    reason: parsed.data.reason,
                    status: "BOOKED",
                },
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

            return { kind: "CREATED" as const, appointment: created };
        });

        if (result.kind === "NOT_FOUND") {
            return NextResponse.json({ error: result.message }, { status: 404 });
        }

        if (result.kind === "CONFLICT") {
            return NextResponse.json({ error: result.message }, { status: 409 });
        }

        return NextResponse.json({ appointment: result.appointment }, { status: 201 });
    } catch (err) {
        return handleApiError(err, "Failed to book appointment", "POST /api/appointments");
    }
}
