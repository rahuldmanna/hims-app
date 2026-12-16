import { z } from "zod";

export const createDischargeSchema = z.object({
    admissionId: z.string().trim().min(1, "Active admission is required"),
    dischargeAt: z
        .string()
        .trim()
        .optional()
        .or(z.literal(""))
        .transform((val) => (val ? val : undefined)),
    diagnosis: z.string().trim().min(2, "Final diagnosis is required").max(1000),
    summary: z.string().trim().min(4, "Discharge summary is required").max(2500),
    advice: z.string().trim().min(2, "Discharge advice is required").max(1500),
    followUp: z
        .string()
        .trim()
        .max(500)
        .optional()
        .or(z.literal(""))
        .transform((val) => (val ? val : undefined)),
});

export type CreateDischargeInput = z.infer<typeof createDischargeSchema>;
