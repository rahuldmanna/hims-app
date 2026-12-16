import { prisma } from "@/lib/prisma";
import { requireSessionRole } from "@/lib/require-role";
import { BillingManager } from "@/components/billing-manager";

export default async function BillingPage() {
    const session = await requireSessionRole(["ADMIN", "RECEPTION", "DOCTOR", "BILLING"]);

    const [bills, patients, admissions] = await Promise.all([
        prisma.bill.findMany({
            include: {
                patient: { select: { id: true, uhid: true, fullName: true, phone: true } },
                admission: {
                    select: {
                        id: true,
                        status: true,
                        ward: { select: { name: true } },
                        bed: { select: { bedNumber: true } },
                    },
                },
                items: { orderBy: { createdAt: "asc" } },
                payments: { orderBy: { paidAt: "desc" } },
            },
            orderBy: { createdAt: "desc" },
        }),
        prisma.patient.findMany({
            select: { id: true, uhid: true, fullName: true },
            orderBy: { fullName: "asc" },
        }),
        prisma.admission.findMany({
            select: {
                id: true,
                patientId: true,
                status: true,
                ward: { select: { name: true } },
                bed: { select: { bedNumber: true } },
            },
            orderBy: { admittedAt: "desc" },
        }),
    ]);

    return (
        <BillingManager
            initialBills={bills}
            patients={patients}
            admissions={admissions}
            role={session.role}
        />
    );
}
