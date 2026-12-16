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

async function seedWardsAndBeds() {
    const wardConfigs: Array<{
        name: string;
        floor: string;
        wardType: string;
        beds: Array<{
            bedNumber: string;
            bedType: string;
            status: "AVAILABLE" | "OCCUPIED" | "CLEANING" | "MAINTENANCE";
        }>;
    }> = [
            {
                name: "General Ward A",
                floor: "1st Floor",
                wardType: "General",
                beds: [
                    { bedNumber: "GW-101", bedType: "Standard", status: "AVAILABLE" },
                    { bedNumber: "GW-102", bedType: "Standard", status: "AVAILABLE" },
                    { bedNumber: "GW-103", bedType: "Standard", status: "CLEANING" },
                ],
            },
            {
                name: "Private Wing B",
                floor: "2nd Floor",
                wardType: "Private",
                beds: [
                    { bedNumber: "PW-201", bedType: "Deluxe Room", status: "AVAILABLE" },
                    { bedNumber: "PW-202", bedType: "Deluxe Room", status: "AVAILABLE" },
                ],
            },
            {
                name: "ICU Ward C",
                floor: "3rd Floor",
                wardType: "ICU",
                beds: [
                    { bedNumber: "ICU-301", bedType: "Ventilator Bed", status: "AVAILABLE" },
                    { bedNumber: "ICU-302", bedType: "Monitor Bed", status: "AVAILABLE" },
                ],
            },
        ];

    for (const cfg of wardConfigs) {
        const ward = await prisma.ward.upsert({
            where: { name: cfg.name },
            update: { floor: cfg.floor, wardType: cfg.wardType },
            create: { name: cfg.name, floor: cfg.floor, wardType: cfg.wardType },
        });

        for (const b of cfg.beds) {
            await prisma.bed.upsert({
                where: { wardId_bedNumber: { wardId: ward.id, bedNumber: b.bedNumber } },
                update: { bedType: b.bedType },
                create: {
                    wardId: ward.id,
                    bedNumber: b.bedNumber,
                    bedType: b.bedType,
                    status: b.status,
                },
            });
        }
    }
}

async function seedSampleWorkflow() {
    const aarav = await prisma.patient.findFirst({ where: { phone: "9876543210" } });
    const priya = await prisma.patient.findFirst({ where: { phone: "9876543220" } });
    const mohanlal = await prisma.patient.findFirst({ where: { phone: "9876543230" } });
    const medDoctor = await prisma.doctor.findFirst({ where: { name: "Dr. Kavita Nair" } });
    const gwWard = await prisma.ward.findUnique({ where: { name: "General Ward A" } });

    if (!aarav || !priya || !mohanlal || !medDoctor || !gwWard) return;

    // 1. Seed a completed OPD appointment + consultation for Aarav Sharma
    const aaravSlot = new Date("2026-12-16T10:00:00.000Z");
    let aaravAppt = await prisma.appointment.findFirst({
        where: { doctorId: medDoctor.id, dateTime: aaravSlot },
    });

    if (!aaravAppt) {
        aaravAppt = await prisma.appointment.create({
            data: {
                patientId: aarav.id,
                doctorId: medDoctor.id,
                department: medDoctor.department,
                dateTime: aaravSlot,
                reason: "Persistent fever and sore throat",
                status: "COMPLETED",
            },
        });
    }

    await prisma.consultation.upsert({
        where: { appointmentId: aaravAppt.id },
        update: {},
        create: {
            appointmentId: aaravAppt.id,
            patientId: aarav.id,
            doctorId: medDoctor.id,
            symptoms: "Fever (100.8°F), sore throat, mild body ache",
            diagnosis: "Acute viral pharyngitis",
            notes: "Vitals stable; throat mildly erythematous.",
            advice: "Warm saline gargles, oral hydration, rest for 3 days.",
            prescription: "1. Paracetamol 500mg — 1 tab every 6h if fever > 99.5°F\n2. Cetirizine 10mg — 1 tab at night x 5 days",
        },
    });

    // 2. Seed a booked appointment for Priya Gupta
    const priyaSlot = new Date("2026-12-16T11:30:00.000Z");
    const existingPriyaAppt = await prisma.appointment.findFirst({
        where: { doctorId: medDoctor.id, dateTime: priyaSlot },
    });
    if (!existingPriyaAppt) {
        await prisma.appointment.create({
            data: {
                patientId: priya.id,
                doctorId: medDoctor.id,
                department: medDoctor.department,
                dateTime: priyaSlot,
                reason: "Routine health checkup and blood work review",
                status: "CONFIRMED",
            },
        });
    }

    // 3. Seed one active admission & bill (partially paid) for Mohanlal Yadav on GW-103 (or GW-102)
    const existingMohanAdmission = await prisma.admission.findFirst({
        where: { patientId: mohanlal.id, status: "ADMITTED" },
    });

    if (!existingMohanAdmission) {
        const sampleBed = await prisma.bed.findFirst({
            where: { wardId: gwWard.id, status: "AVAILABLE" },
            orderBy: { bedNumber: "desc" },
        });

        if (sampleBed) {
            const admission = await prisma.$transaction(async (tx) => {
                const createdAdm = await tx.admission.create({
                    data: {
                        patientId: mohanlal.id,
                        doctorId: medDoctor.id,
                        wardId: gwWard.id,
                        bedId: sampleBed.id,
                        department: medDoctor.department,
                        reason: "Observation and IV hydration",
                        status: "ADMITTED",
                        admittedAt: new Date("2026-12-15T16:00:00.000Z"),
                    },
                });

                await tx.bed.update({
                    where: { id: sampleBed.id },
                    data: { status: "OCCUPIED" },
                });

                return createdAdm;
            });

            const existingBill = await prisma.bill.findFirst({
                where: { admissionId: admission.id },
            });

            if (!existingBill) {
                // Amounts in integer paise: ₹1,500 (150000) + ₹500 (50000) = ₹2,000 (200000); ₹1,000 (100000) paid
                await prisma.bill.create({
                    data: {
                        billNumber: "BILL-2026-100001",
                        patientId: mohanlal.id,
                        admissionId: admission.id,
                        subtotalPaise: 200000,
                        discountPaise: 0,
                        taxPaise: 0,
                        totalPaise: 200000,
                        paidPaise: 100000,
                        balancePaise: 100000,
                        paymentStatus: "PARTIALLY_PAID",
                        items: {
                            create: [
                                {
                                    category: "ROOM_BED",
                                    description: "General Ward Bed Charge (1 day)",
                                    quantity: 1,
                                    unitPricePaise: 150000,
                                    lineTotalPaise: 150000,
                                },
                                {
                                    category: "LAB",
                                    description: "CBC & Metabolic Panel",
                                    quantity: 1,
                                    unitPricePaise: 50000,
                                    lineTotalPaise: 50000,
                                },
                            ],
                        },
                        payments: {
                            create: [
                                {
                                    amountPaise: 100000,
                                    mode: "UPI",
                                    reference: "SEED-UPI-1001",
                                },
                            ],
                        },
                    },
                });
            }
        }
    }
}

async function main() {
    await seedUsers();
    await seedDoctors();
    await seedPatients();
    await seedWardsAndBeds();
    await seedSampleWorkflow();
    console.log("Extended seed completed successfully.");
}

main()
    .catch((err) => {
        console.error("Seed error:", err);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });
