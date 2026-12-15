import { z } from "zod";

export const saveConsultationSchema = z.object({
    appointmentId: z.string().trim().min(1, "Appointment ID is required"),
    symptoms: z.string().trim().min(2, "Symptoms are required").max(1000),
    diagnosis: z.string().trim().min(2, "Diagnosis is required").max(1000),
    notes: z.string().trim().max(2000).optional().default(""),
    advice: z.string().trim().max(1000).optional().default(""),
    prescription: z.string().trim().min(2, "Prescription or medication plan is required").max(2000),
});

export type SaveConsultationInput = z.infer<typeof saveConsultationSchema>;
