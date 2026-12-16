import { z } from "zod";

export const BED_STATUSES = [
    "AVAILABLE",
    "OCCUPIED",
    "CLEANING",
    "MAINTENANCE",
] as const;

export const createWardSchema = z.object({
    name: z.string().trim().min(2, "Ward name is required").max(80),
    floor: z
        .string()
        .trim()
        .max(40)
        .optional()
        .or(z.literal(""))
        .transform((val) => (val ? val : undefined)),
    wardType: z.string().trim().min(2, "Ward type is required").max(60),
});

export const createBedSchema = z.object({
    wardId: z.string().trim().min(1, "Ward is required"),
    bedNumber: z.string().trim().min(1, "Bed number is required").max(30),
    bedType: z.string().trim().min(2, "Bed type is required").max(60),
    status: z.enum(["AVAILABLE", "CLEANING", "MAINTENANCE"]).optional().default("AVAILABLE"),
});

export const updateBedStatusSchema = z.object({
    status: z.enum(BED_STATUSES),
});

export type CreateWardInput = z.infer<typeof createWardSchema>;
export type CreateBedInput = z.infer<typeof createBedSchema>;
export type UpdateBedStatusInput = z.infer<typeof updateBedStatusSchema>;
