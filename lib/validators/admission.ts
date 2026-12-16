import { z } from "zod";

export const createAdmissionSchema = z.object({
    patientId: z.string().trim().min(1, "Patient is required"),
    doctorId: z.string().trim().min(1, "Attending doctor is required"),
    bedId: z.string().trim().min(1, "Available bed is required"),
    department: z.string().trim().min(2, "Department is required").max(100),
    reason: z.string().trim().min(3, "Reason for admission is required").max(500),
    admittedAt: z
        .string()
        .trim()
        .optional()
        .or(z.literal(""))
        .transform((val) => (val ? val : undefined)),
});

export type CreateAdmissionInput = z.infer<typeof createAdmissionSchema>;
