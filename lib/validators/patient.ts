import { z } from "zod";

export const createPatientSchema = z
    .object({
        fullName: z.string().trim().min(2, "Full name is required").max(120),
        dateOfBirth: z
            .string()
            .trim()
            .optional()
            .or(z.literal(""))
            .transform((val) => (val ? val : undefined)),
        age: z.coerce.number().int().min(0).max(130).optional().nullable(),
        gender: z.enum(["MALE", "FEMALE", "OTHER"]),
        phone: z
            .string()
            .trim()
            .min(7, "Phone number is required")
            .max(20),
        email: z
            .string()
            .trim()
            .email("Invalid email")
            .optional()
            .or(z.literal(""))
            .transform((val) => (val ? val : undefined)),
        address: z.string().trim().min(4, "Address is required").max(300),
        emergencyContactName: z
            .string()
            .trim()
            .min(2, "Emergency contact name is required")
            .max(120),
        emergencyContactPhone: z
            .string()
            .trim()
            .min(7, "Emergency contact phone is required")
            .max(20),
    })
    .refine((data) => Boolean(data.dateOfBirth) || typeof data.age === "number", {
        message: "Provide either Date of Birth or Age",
        path: ["age"],
    });

export const updatePatientSchema = z.object({
    fullName: z.string().trim().min(2).max(120).optional(),
    dateOfBirth: z
        .string()
        .trim()
        .optional()
        .nullable()
        .transform((val) => (val === "" ? null : val)),
    age: z.coerce.number().int().min(0).max(130).optional().nullable(),
    gender: z.enum(["MALE", "FEMALE", "OTHER"]).optional(),
    phone: z.string().trim().min(7).max(20).optional(),
    email: z
        .string()
        .trim()
        .email()
        .optional()
        .nullable()
        .transform((val) => (val === "" ? null : val)),
    address: z.string().trim().min(4).max(300).optional(),
    emergencyContactName: z.string().trim().min(2).max(120).optional(),
    emergencyContactPhone: z.string().trim().min(7).max(20).optional(),
});

export type CreatePatientInput = z.infer<typeof createPatientSchema>;
export type UpdatePatientInput = z.infer<typeof updatePatientSchema>;
