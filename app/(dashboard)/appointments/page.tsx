import { prisma } from "@/lib/prisma";
import { requireSessionRole } from "@/lib/require-role";
import { AppointmentsManager } from "@/components/appointments-manager";

export default async function AppointmentsPage() {
    const session = await requireSessionRole(["ADMIN", "RECEPTION", "DOCTOR", "BILLING"]);

    const [appointments, patients, doctors] = await Promise.all([
        prisma.appointment.findMany({
            include: {
                patient: {
                    select: { id: true, uhid: true, fullName: true, phone: true },
                },
                doctor: {
                    select: { id: true, name: true, department: true, speciality: true },
                },
                consultation: true,
            },
            orderBy: { dateTime: "asc" },
        }),
        prisma.patient.findMany({
            select: { id: true, uhid: true, fullName: true },
            orderBy: { fullName: "asc" },
        }),
        prisma.doctor.findMany({
            where: { active: true },
            select: { id: true, name: true, department: true, speciality: true, availability: true },
            orderBy: { name: "asc" },
        }),
    ]);

    return (
        <AppointmentsManager
            initialAppointments={appointments}
            patients={patients}
            doctors={doctors}
            role={session.role}
        />
    );
}
