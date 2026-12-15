import "dotenv/config";
import { PrismaClient, Gender, UserRole } from "@prisma/client";
import { hashPassword } from "../lib/auth";
import { generateNextUhid } from "../lib/uhid";

const prisma = new PrismaClient();

async function seedUsers() {
    const demoPasswordHash = await hashPassword("DemoPass@123");

    const staffAccounts: Array<{
        name: string;
        email: string;
        role: UserRole;
    }> = [
            { name: "Dr. Rohan Kulkarni (Admin)", email: "admin@hims.local", role: "ADMIN" },
            { name: "Meera Nair (Reception)", email: "reception@hims.local", role: "RECEPTION" },
            { name: "Dr. Kavita Nair", email: "doctor@hims.local", role: "DOCTOR" },
            { name: "Suresh Iyer (Billing)", email: "billing@hims.local", role: "BILLING" },
        ];

    for (const account of staffAccounts) {
        await prisma.user.upsert({
            where: { email: account.email },
            update: {
                name: account.name,
                role: account.role,
                active: true,
            },
            create: {
                name: account.name,
                email: account.email,
                passwordHash: demoPasswordHash,
                role: account.role,
                active: true,
            },
        });
    }
}

async function seedDoctors() {
    const doctorSeeds = [
        {
            name: "Dr. Kavita Nair",
            department: "General Medicine",
            speciality: "Internal Medicine",
            availability: "Mon–Sat, 09:00–14:00",
            active: true,
        },
        {
            name: "Dr. Siddharth Verma",
            department: "Orthopedics",
            speciality: "Joint & Trauma Care",
            availability: "Mon–Fri, 10:00–16:00",
            active: true,
        },
        {
            name: "Dr. Ananya Deshmukh",
            department: "Cardiology",
            speciality: "Non-Invasive Cardiology",
            availability: "Tue–Sat, 11:00–17:00",
            active: true,
        },
    ];

    const existingDoctors = await prisma.doctor.findMany({
        select: { id: true, name: true, department: true },
    });

    for (const doc of doctorSeeds) {
        const match = existingDoctors.find(
            (item) => item.name === doc.name && item.department === doc.department
        );
        if (!match) {
            await prisma.doctor.create({ data: doc });
        }
    }
}

async function seedPatients() {
    const patientSeeds: Array<{
        fullName: string;
        age: number;
        gender: Gender;
        phone: string;
        email?: string;
        address: string;
        emergencyContactName: string;
        emergencyContactPhone: string;
    }> = [
            {
                fullName: "Aarav Sharma",
                age: 32,
                gender: "MALE",
                phone: "9876543210",
                email: "aarav.demo@example.com",
                address: "18 Assi Ghat Road, Varanasi, UP",
                emergencyContactName: "Vikram Sharma",
                emergencyContactPhone: "9876543211",
            },
            {
                fullName: "Priya Gupta",
                age: 26,
                gender: "FEMALE",
                phone: "9876543220",
                email: "priya.demo@example.com",
                address: "44 Sigra Main Road, Varanasi, UP",
                emergencyContactName: "Ramesh Gupta",
                emergencyContactPhone: "9876543221",
            },
            {
                fullName: "Mohanlal Yadav",
                age: 58,
                gender: "MALE",
                phone: "9876543230",
                address: "9 Lanka Chauraha, Varanasi, UP",
                emergencyContactName: "Sunita Yadav",
                emergencyContactPhone: "9876543231",
            },
        ];

    for (const p of patientSeeds) {
        const existing = await prisma.patient.findFirst({
            where: { phone: p.phone },
            select: { id: true },
        });

        if (!existing) {
            await prisma.$transaction(async (tx) => {
                const uhid = await generateNextUhid(tx, 2026);
                await tx.patient.create({
                    data: {
                        uhid,
                        fullName: p.fullName,
                        age: p.age,
                        gender: p.gender,
                        phone: p.phone,
                        email: p.email ?? null,
                        address: p.address,
                        emergencyContactName: p.emergencyContactName,
                        emergencyContactPhone: p.emergencyContactPhone,
                    },
                });
            });
        }
    }
}

async function main() {
    await seedUsers();
    await seedDoctors();
    await seedPatients();
    console.log("Seed completed successfully (users, doctors, patients).");
}

main()
    .catch((err) => {
        console.error("Seed error:", err);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
