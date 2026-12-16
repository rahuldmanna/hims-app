import { prisma } from "@/lib/prisma";
import { requireSessionRole } from "@/lib/require-role";
import { BedsManager } from "@/components/beds-manager";

export default async function BedsPage() {
    const session = await requireSessionRole(["ADMIN", "RECEPTION", "DOCTOR"]);

    const [wards, beds] = await Promise.all([
        prisma.ward.findMany({
            orderBy: { name: "asc" },
        }),
        prisma.bed.findMany({
            include: {
                ward: {
                    select: {
                        id: true,
                        name: true,
                        wardType: true,
                        floor: true,
                        createdAt: true,
                        updatedAt: true,
                    },
                },
                admissions: {
                    include: {
                        patient: {
                            select: {
                                uhid: true,
                                fullName: true,
                            },
                        },
                    },
                },
            },
            orderBy: [{ ward: { name: "asc" } }, { bedNumber: "asc" }],
        }),
    ]);

    return <BedsManager initialWards={wards} initialBeds={beds} role={session.role} />;
}