import { prisma } from "@/lib/prisma";
import { requireSessionRole } from "@/lib/require-role";
import { PatientsManager } from "@/components/patients-manager";

export default async function PatientsPage() {
    const session = await requireSessionRole(["ADMIN", "RECEPTION", "DOCTOR", "BILLING"]);

    const patients = await prisma.patient.findMany({
        orderBy: { createdAt: "desc" },
    });

    return <PatientsManager initialPatients={patients} role={session.role} />;
}
