import { prisma } from "@/lib/prisma";
import { requireSessionRole } from "@/lib/require-role";
import { DashboardOverview } from "@/components/dashboard-overview";


export default async function DashboardHomePage() {
  await requireSessionRole(["ADMIN", "RECEPTION", "DOCTOR", "BILLING"]);

  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);

  const endOfToday = new Date();
  endOfToday.setHours(23, 59, 59, 999);

  const [
    totalPatients,
    todaysAppointments,
    occupiedBeds,
    availableBeds,
    totalBeds,
    activeAdmissions,
    pendingAggregate,
    recentAppointments,
    recentBills,
  ] = await Promise.all([
    prisma.patient.count(),
    prisma.appointment.count({
      where: {
        dateTime: { gte: startOfToday, lte: endOfToday },
        status: { not: "CANCELLED" },
      },
    }),
    prisma.bed.count({ where: { status: "OCCUPIED" } }),
    prisma.bed.count({ where: { status: "AVAILABLE" } }),
    prisma.bed.count(),
    prisma.admission.count({ where: { status: "ADMITTED" } }),
    prisma.bill.aggregate({
      where: { balancePaise: { gt: 0 } },
      _sum: { balancePaise: true },
    }),
    prisma.appointment.findMany({
      take: 25,
      orderBy: { dateTime: "desc" },
      include: {
        patient: { select: { id: true, uhid: true, fullName: true, phone: true } },
        doctor: { select: { name: true } },
      },
    }),
    prisma.bill.findMany({
      take: 25,
      orderBy: { createdAt: "desc" },
      include: {
        patient: { select: { id: true, uhid: true, fullName: true } },
      },
    }),
  ]);

  return (
    <DashboardOverview
      metrics={{
        totalPatients,
        todaysAppointments,
        occupiedBeds,
        availableBeds,
        totalBeds,
        activeAdmissions,
        pendingDuesPaise: pendingAggregate._sum.balancePaise ?? 0,
      }}
      recentAppointments={recentAppointments.map((a) => ({
        id: a.id,
        dateTime: a.dateTime.toISOString(),
        status: a.status,
        department: a.department,
        reason: a.reason,
        patient: a.patient,
        doctor: a.doctor,
      }))}
      recentBills={recentBills.map((b) => ({
        id: b.id,
        billNumber: b.billNumber,
        createdAt: b.createdAt.toISOString(),
        totalPaise: b.totalPaise,
        paidPaise: b.paidPaise,
        balancePaise: b.balancePaise,
        paymentStatus: b.paymentStatus,
        patient: b.patient,
      }))}
    />
  );
}
