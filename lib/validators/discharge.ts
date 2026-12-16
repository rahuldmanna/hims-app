import { z } from "zod";

export const createDischargeSchema = z
    .object({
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
        adminOverride: z.boolean().optional().default(false),
        overrideReason: z
            .string()
            .trim()
            .max(600)
            .optional()
            .or(z.literal(""))
            .transform((val) => (val ? val : undefined)),
    })
    .superRefine((data, ctx) => {
        if (data.adminOverride && (!data.overrideReason || data.overrideReason.length < 5)) {
            ctx.addIssue({
                code: z.ZodIssueCode.custom,
                path: ["overrideReason"],
                message: "Provide an override reason (at least 5 characters) when using Admin override",
            });
        }
    });

export type CreateDischargeInput = z.infer<typeof createDischargeSchema>;
