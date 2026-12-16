import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireSessionRole } from "@/lib/require-role";
import { PatientProfileView } from "@/components/patient-profile-view";

export default async function PatientProfilePage({
    params,
}: {
    params: Promise<{ id: string }>;
}) {
    await requireSessionRole(["ADMIN", "RECEPTION", "DOCTOR", "BILLING"]);
    const { id } = await params;

    const patient = await prisma.patient.findUnique({
        where: { id },
        include: {
            appointments: {
                include: {
                    doctor: { select: { name: true, department: true, speciality: true } },
                    consultation: true,
                },
                orderBy: { dateTime: "desc" },
            },
            admissions: {
                include: {
                    doctor: { select: { name: true, department: true } },
                    ward: { select: { name: true } },
                    bed: { select: { bedNumber: true } },
                    discharge: true,
                },
                orderBy: { admittedAt: "desc" },
            },
            bills: {
                include: {
                    items: { orderBy: { createdAt: "asc" } },
                    payments: { orderBy: { paidAt: "desc" } },
                },
                orderBy: { createdAt: "desc" },
            },
        },
    });

    if (!patient) {
        notFound();
    }

    return <PatientProfileView patient={patient} />;
}
