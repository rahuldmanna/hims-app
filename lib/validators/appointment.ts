import { z } from "zod";
import type { AppointmentStatus } from "@prisma/client";

export const APPOINTMENT_STATUSES = [
    "BOOKED",
    "CONFIRMED",
    "CHECKED_IN",
    "COMPLETED",
    "CANCELLED",
] as const;

export const ALLOWED_STATUS_TRANSITIONS: Record<AppointmentStatus, AppointmentStatus[]> = {
    BOOKED: ["CONFIRMED", "CHECKED_IN", "CANCELLED"],
    CONFIRMED: ["CHECKED_IN", "CANCELLED"],
    CHECKED_IN: ["COMPLETED", "CANCELLED"],
    COMPLETED: [],
    CANCELLED: [],
};

export function canTransitionAppointmentStatus(
    current: AppointmentStatus,
    next: AppointmentStatus
): boolean {
    return ALLOWED_STATUS_TRANSITIONS[current].includes(next);
}

export const createAppointmentSchema = z.object({
    patientId: z.string().trim().min(1, "Patient is required"),
    doctorId: z.string().trim().min(1, "Doctor is required"),
    department: z.string().trim().min(2, "Department is required").max(100),
    dateTime: z.string().trim().min(1, "Date and time slot is required"),
    reason: z.string().trim().min(2, "Reason for visit is required").max(400),
});

export const updateAppointmentStatusSchema = z.object({
    status: z.enum(APPOINTMENT_STATUSES),
});

export type CreateAppointmentInput = z.infer<typeof createAppointmentSchema>;
export type UpdateAppointmentStatusInput = z.infer<typeof updateAppointmentStatusSchema>;
