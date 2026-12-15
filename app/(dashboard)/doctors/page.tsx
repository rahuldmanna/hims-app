import { prisma } from "@/lib/prisma";
import { requireSessionRole } from "@/lib/require-role";
import { DoctorsManager } from "@/components/doctors-manager";

export default async function DoctorsPage() {
    const session = await requireSessionRole(["ADMIN", "RECEPTION", "DOCTOR", "BILLING"]);

    const doctors = await prisma.doctor.findMany({
        orderBy: [{ active: "desc" }, { name: "asc" }],
    });

    return <DoctorsManager initialDoctors={doctors} role={session.role} />;
}
