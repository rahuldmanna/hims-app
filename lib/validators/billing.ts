import { z } from "zod";

export const BILL_CATEGORIES = [
    "CONSULTATION",
    "ROOM_BED",
    "PROCEDURE",
    "LAB",
    "PHARMACY",
    "OTHER",
] as const;

export const createBillSchema = z.object({
    patientId: z.string().trim().min(1, "Patient is required"),
    admissionId: z
        .string()
        .trim()
        .optional()
        .or(z.literal(""))
        .transform((val) => (val ? val : undefined)),
    discountPaise: z.coerce
        .number()
        .int("Discount must be an integer in paise")
        .min(0, "Discount cannot be negative")
        .optional()
        .default(0),
});

export const addBillItemSchema = z.object({
    category: z.enum(BILL_CATEGORIES),
    description: z.string().trim().min(2, "Item description is required").max(200),
    quantity: z.coerce
        .number()
        .int("Quantity must be a whole number")
        .min(1, "Quantity must be at least 1")
        .max(1000),
    unitPricePaise: z.coerce
        .number()
        .int("Unit price must be an integer in paise")
        .min(1, "Unit price must be greater than 0 paise"),
});

export type CreateBillInput = z.infer<typeof createBillSchema>;
export type AddBillItemInput = z.infer<typeof addBillItemSchema>;

export const PAYMENT_MODES = ["CASH", "UPI", "CARD", "BANK_TRANSFER"] as const;

export const recordPaymentSchema = z.object({
    amountPaise: z.coerce
        .number()
        .int("Payment amount must be an integer in paise")
        .min(1, "Payment amount must be greater than 0 paise"),
    mode: z.enum(PAYMENT_MODES),
    reference: z
        .string()
        .trim()
        .max(120)
        .optional()
        .or(z.literal(""))
        .transform((val) => (val ? val : undefined)),
});

export type RecordPaymentInput = z.infer<typeof recordPaymentSchema>;

