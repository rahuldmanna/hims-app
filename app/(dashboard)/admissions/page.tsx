import { prisma } from "@/lib/prisma";
import { requireSessionRole } from "@/lib/require-role";
import { AdmissionsManager } from "@/components/admissions-manager";

export default async function AdmissionsPage() {
    const session = await requireSessionRole(["ADMIN", "RECEPTION", "DOCTOR", "BILLING"]);

    const [admissions, patients, doctors, availableBeds] = await Promise.all([
        prisma.admission.findMany({
            include: {
                patient: {
                    select: { id: true, uhid: true, fullName: true, phone: true, gender: true, age: true },
                },
                doctor: {
                    select: { id: true, name: true, department: true, speciality: true },
                },
                ward: {
                    select: { id: true, name: true, floor: true, wardType: true },
                },
                bed: {
                    select: { id: true, bedNumber: true, bedType: true, status: true },
                },
            },
            orderBy: [{ status: "asc" }, { admittedAt: "desc" }],
        }),
        prisma.patient.findMany({
            select: { id: true, uhid: true, fullName: true },
            orderBy: { fullName: "asc" },
        }),
        prisma.doctor.findMany({
            where: { active: true },
            select: { id: true, name: true, department: true, speciality: true },
            orderBy: { name: "asc" },
        }),
        prisma.bed.findMany({
            where: { status: "AVAILABLE" },
            select: {
                id: true,
                bedNumber: true,
                bedType: true,
                wardId: true,
                ward: { select: { id: true, name: true, wardType: true } },
            },
            orderBy: [{ ward: { name: "asc" } }, { bedNumber: "asc" }],
        }),
    ]);

    return (
        <AdmissionsManager
            initialAdmissions={admissions}
            patients={patients}
            doctors={doctors}
            initialAvailableBeds={availableBeds}
            role={session.role}
        />
    );
}
