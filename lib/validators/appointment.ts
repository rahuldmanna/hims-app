import { z } from "zod";

export const createAppointmentSchema = z.object({
    patientId: z.string().trim().min(1, "Patient is required"),
    doctorId: z.string().trim().min(1, "Doctor is required"),
    department: z.string().trim().min(2, "Department is required").max(100),
    dateTime: z.string().trim().min(1, "Date and time slot is required"),
    reason: z.string().trim().min(2, "Reason for visit is required").max(400),
});

export type CreateAppointmentInput = z.infer<typeof createAppointmentSchema>;
