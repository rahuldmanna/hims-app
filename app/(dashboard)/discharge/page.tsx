import { prisma } from "@/lib/prisma";
import { requireSessionRole } from "@/lib/require-role";
import { DischargeManager } from "@/components/discharge-manager";

export default async function DischargePage() {
    const session = await requireSessionRole(["ADMIN", "RECEPTION", "DOCTOR", "BILLING"]);

    const [activeAdmissions, discharges] = await Promise.all([
        prisma.admission.findMany({
            where: { status: "ADMITTED" },
            include: {
                patient: {
                    select: {
                        id: true,
                        uhid: true,
                        fullName: true,
                        phone: true,
                        bills: {
                            select: {
                                id: true,
                                billNumber: true,
                                totalPaise: true,
                                paidPaise: true,
                                balancePaise: true,
                                paymentStatus: true,
                            },
                        },
                    },
                },
                doctor: { select: { id: true, name: true, department: true } },
                ward: { select: { id: true, name: true } },
                bed: { select: { id: true, bedNumber: true } },
            },
            orderBy: { admittedAt: "desc" },
        }),
        prisma.discharge.findMany({
            include: {
                admission: {
                    include: {
                        patient: { select: { id: true, uhid: true, fullName: true, phone: true } },
                        doctor: { select: { id: true, name: true, department: true } },
                        ward: { select: { id: true, name: true } },
                        bed: { select: { id: true, bedNumber: true } },
                        bills: {
                            select: {
                                id: true,
                                billNumber: true,
                                totalPaise: true,
                                paidPaise: true,
                                balancePaise: true,
                                paymentStatus: true,
                            },
                        },
                    },
                },
            },
            orderBy: { dischargeAt: "desc" },
        }),
    ]);

    return (
        <DischargeManager
            initialActiveAdmissions={activeAdmissions}
            initialDischarges={discharges}
            role={session.role}
        />
    );
}
