import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError, parseJsonBody } from "@/lib/api-error";
import { requireRouteRole } from "@/lib/require-role";
import { saveConsultationSchema } from "@/lib/validators/consultation";

const CONSULTATION_READ_ROLES = ["ADMIN", "DOCTOR", "RECEPTION", "BILLING"] as const;
const CONSULTATION_WRITE_ROLES = ["ADMIN", "DOCTOR"] as const;

export async function GET(req: Request) {
    const guard = await requireRouteRole([...CONSULTATION_READ_ROLES]);
    if (!guard.ok) return guard.response;

    try {
        const { searchParams } = new URL(req.url);
        const appointmentId = searchParams.get("appointmentId")?.trim();

        const consultations = await prisma.consultation.findMany({
            where: appointmentId ? { appointmentId } : undefined,
            include: {
                patient: { select: { id: true, uhid: true, fullName: true } },
                doctor: { select: { id: true, name: true, department: true } },
                appointment: { select: { id: true, dateTime: true, status: true, reason: true } },
            },
            orderBy: { createdAt: "desc" },
        });

        return NextResponse.json({ consultations });
    } catch (err) {
        return handleApiError(err, "Failed to load consultations", "GET /api/consultations");
    }
}

export async function POST(req: Request) {
    const guard = await requireRouteRole([...CONSULTATION_WRITE_ROLES]);
    if (!guard.ok) return guard.response;

    try {
        const bodyResult = await parseJsonBody(req);
        if (!bodyResult.ok) return bodyResult.response;
        const parsed = saveConsultationSchema.safeParse(bodyResult.data);

        if (!parsed.success) {
            return NextResponse.json(
                { error: "Validation failed", issues: parsed.error.flatten() },
                { status: 400 }
            );
        }

        const result = await prisma.$transaction(async (tx) => {
            const appointment = await tx.appointment.findUnique({
                where: { id: parsed.data.appointmentId },
                select: {
                    id: true,
                    patientId: true,
                    doctorId: true,
                    status: true,
                },
            });

            if (!appointment) {
                return { kind: "NOT_FOUND" as const, message: "Appointment not found" };
            }

            if (appointment.status === "CANCELLED") {
                return {
                    kind: "INVALID_STATE" as const,
                    message: "Cannot record a consultation for a cancelled appointment",
                };
            }

            const consultation = await tx.consultation.upsert({
                where: { appointmentId: appointment.id },
                update: {
                    symptoms: parsed.data.symptoms,
                    diagnosis: parsed.data.diagnosis,
                    notes: parsed.data.notes,
                    advice: parsed.data.advice,
                    prescription: parsed.data.prescription,
                },
                create: {
                    appointmentId: appointment.id,
                    patientId: appointment.patientId,
                    doctorId: appointment.doctorId,
                    symptoms: parsed.data.symptoms,
                    diagnosis: parsed.data.diagnosis,
                    notes: parsed.data.notes,
                    advice: parsed.data.advice,
                    prescription: parsed.data.prescription,
                },
            });

            const updatedAppointment = await tx.appointment.update({
                where: { id: appointment.id },
                data: { status: "COMPLETED" },
                include: {
                    patient: { select: { id: true, uhid: true, fullName: true, phone: true } },
                    doctor: { select: { id: true, name: true, department: true, speciality: true } },
                    consultation: true,
                },
            });

            return {
                kind: "OK" as const,
                consultation,
                appointment: updatedAppointment,
            };
        });

        if (result.kind === "NOT_FOUND") {
            return NextResponse.json({ error: result.message }, { status: 404 });
        }

        if (result.kind === "INVALID_STATE") {
            return NextResponse.json({ error: result.message }, { status: 409 });
        }

        return NextResponse.json(
            { consultation: result.consultation, appointment: result.appointment },
            { status: 201 }
        );
    } catch (err) {
        return handleApiError(err, "Failed to save consultation", "POST /api/consultations");
    }
}
