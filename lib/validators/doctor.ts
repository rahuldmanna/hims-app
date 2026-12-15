import { z } from "zod";

export const createDoctorSchema = z.object({
    name: z.string().trim().min(2, "Doctor name is required").max(120),
    department: z.string().trim().min(2, "Department is required").max(100),
    speciality: z.string().trim().min(2, "Speciality is required").max(120),
    availability: z
        .string()
        .trim()
        .min(3, "Availability schedule is required")
        .max(200),
    active: z.boolean().optional().default(true),
});

export const updateDoctorSchema = z.object({
    name: z.string().trim().min(2).max(120).optional(),
    department: z.string().trim().min(2).max(100).optional(),
    speciality: z.string().trim().min(2).max(120).optional(),
    availability: z.string().trim().min(3).max(200).optional(),
    active: z.boolean().optional(),
});

export type CreateDoctorInput = z.infer<typeof createDoctorSchema>;
export type UpdateDoctorInput = z.infer<typeof updateDoctorSchema>;
