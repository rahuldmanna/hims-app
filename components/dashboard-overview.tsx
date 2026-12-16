"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import type { AppointmentStatus, PaymentStatus } from "@prisma/client";
import { Search, X } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import { formatPaise } from "@/lib/billing";
import { EmptyState } from "@/components/empty-state";

export interface DashboardMetrics {
    totalPatients: number;
    todaysAppointments: number;
    occupiedBeds: number;
    availableBeds: number;
    totalBeds: number;
    activeAdmissions: number;
    pendingDuesPaise: number;
}

export interface DashboardAppointmentRow {
    id: string;
    dateTime: string;
    status: AppointmentStatus;
    department: string;
    reason: string;
    patient: {
        id: string;
        uhid: string;
        fullName: string;
        phone: string;
    };
    doctor: {
        name: string;
    };
}

export interface DashboardBillRow {
    id: string;
    billNumber: string;
    createdAt: string;
    totalPaise: number;
    paidPaise: number;
    balancePaise: number;
    paymentStatus: PaymentStatus;
    patient: {
        id: string;
        uhid: string;
        fullName: string;
    };
}

interface DashboardOverviewProps {
    metrics: DashboardMetrics;
    recentAppointments: DashboardAppointmentRow[];
    recentBills: DashboardBillRow[];
}

export function DashboardOverview({
    metrics,
    recentAppointments,
    recentBills,
}: DashboardOverviewProps) {
    const [reportTab, setReportTab] = useState<"APPOINTMENTS" | "BILLING">("APPOINTMENTS");
    const [searchQuery, setSearchQuery] = useState("");
    const [appointmentStatus, setAppointmentStatus] = useState<"ALL" | AppointmentStatus>("ALL");
    const [paymentStatus, setPaymentStatus] = useState<"ALL" | PaymentStatus>("ALL");

    const filteredAppointments = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return recentAppointments.filter((row) => {
            const matchesStatus = appointmentStatus === "ALL" || row.status === appointmentStatus;
            const matchesQuery =
                !q ||
                row.patient.fullName.toLowerCase().includes(q) ||
                row.patient.uhid.toLowerCase().includes(q) ||
                row.doctor.name.toLowerCase().includes(q) ||
                row.department.toLowerCase().includes(q);
            return matchesStatus && matchesQuery;
        });
    }, [recentAppointments, searchQuery, appointmentStatus]);

    const filteredBills = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return recentBills.filter((row) => {
            const matchesStatus = paymentStatus === "ALL" || row.paymentStatus === paymentStatus;
            const matchesQuery =
                !q ||
                row.billNumber.toLowerCase().includes(q) ||
                row.patient.fullName.toLowerCase().includes(q) ||
                row.patient.uhid.toLowerCase().includes(q);
            return matchesStatus && matchesQuery;
        });
    }, [recentBills, searchQuery, paymentStatus]);

    const hasFilters =
        searchQuery.trim().length > 0 ||
        (reportTab === "APPOINTMENTS" ? appointmentStatus !== "ALL" : paymentStatus !== "ALL");

    function resetFilters() {
        setSearchQuery("");
        setAppointmentStatus("ALL");
        setPaymentStatus("ALL");
    }

    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
                    Hospital Operations Dashboard
                </h1>
                <p className="text-sm text-slate-600">
                    Live snapshot of patients, OPD schedule, inpatient bed occupancy, and pending billing
                    dues.
                </p>
            </div>

            {/* 5 Summary KPI Cards */}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
                <Link href="/patients" className="block">
                    <Card className="h-full transition-colors hover:border-sky-300">
                        <CardHeader className="pb-2">
                            <CardDescription>Total Patients</CardDescription>
                            <CardTitle className="text-2xl">{metrics.totalPatients}</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <p className="text-xs text-slate-500">Registered UHIDs</p>
                        </CardContent>
                    </Card>
                </Link>

                <Link href="/appointments" className="block">
                    <Card className="h-full transition-colors hover:border-sky-300">
                        <CardHeader className="pb-2">
                            <CardDescription>Today&apos;s Appointments</CardDescription>
                            <CardTitle className="text-2xl text-sky-700">{metrics.todaysAppointments}</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <p className="text-xs text-slate-500">Active OPD bookings today</p>
                        </CardContent>
                    </Card>
                </Link>

                <Link href="/beds" className="block">
                    <Card className="h-full transition-colors hover:border-sky-300">
                        <CardHeader className="pb-2">
                            <CardDescription>Occupied / Available Beds</CardDescription>
                            <CardTitle className="text-2xl">
                                <span className="text-rose-700">{metrics.occupiedBeds}</span>
                                <span className="text-slate-400"> / </span>
                                <span className="text-emerald-700">{metrics.availableBeds}</span>
                            </CardTitle>
                        </CardHeader>
                        <CardContent>
                            <p className="text-xs text-slate-500">{metrics.totalBeds} total ward beds</p>
                        </CardContent>
                    </Card>
                </Link>

                <Link href="/admissions" className="block">
                    <Card className="h-full transition-colors hover:border-sky-300">
                        <CardHeader className="pb-2">
                            <CardDescription>Active Admissions</CardDescription>
                            <CardTitle className="text-2xl text-indigo-700">{metrics.activeAdmissions}</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <p className="text-xs text-slate-500">Current IPD inpatients</p>
                        </CardContent>
                    </Card>
                </Link>

                <Link href="/billing" className="block">
                    <Card className="h-full transition-colors hover:border-sky-300">
                        <CardHeader className="pb-2">
                            <CardDescription>Pending Dues</CardDescription>
                            <CardTitle className="text-2xl text-rose-700">
                                {formatPaise(metrics.pendingDuesPaise)}
                            </CardTitle>
                        </CardHeader>
                        <CardContent>
                            <p className="text-xs text-slate-500">Unpaid &amp; partial invoices</p>
                        </CardContent>
                    </Card>
                </Link>
            </div>

            {/* Searchable & Status-Filterable Operational Report */}
            <Card>
                <CardHeader className="space-y-4">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                            <CardTitle>Operational Activity Report</CardTitle>
                            <CardDescription>
                                Switch between Appointments and Billing ledgers, and filter by search term or
                                status.
                            </CardDescription>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                            <Button
                                type="button"
                                size="sm"
                                variant={reportTab === "APPOINTMENTS" ? "default" : "outline"}
                                onClick={() => setReportTab("APPOINTMENTS")}
                            >
                                Appointments ({filteredAppointments.length})
                            </Button>
                            <Button
                                type="button"
                                size="sm"
                                variant={reportTab === "BILLING" ? "default" : "outline"}
                                onClick={() => setReportTab("BILLING")}
                            >
                                Billing &amp; Dues ({filteredBills.length})
                            </Button>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                        <div className="relative sm:col-span-2">
                            <Search className="pointer-events-none absolute top-3 left-3 h-4 w-4 text-slate-400" />
                            <Input
                                aria-label="Search report records"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                placeholder={
                                    reportTab === "APPOINTMENTS"
                                        ? "Search patient, UHID, doctor, or department..."
                                        : "Search bill number, patient name, or UHID..."
                                }
                                className="pl-9"
                            />
                        </div>

                        {reportTab === "APPOINTMENTS" ? (
                            <select
                                aria-label="Filter appointments by status"
                                value={appointmentStatus}
                                onChange={(e) =>
                                    setAppointmentStatus(e.target.value as "ALL" | AppointmentStatus)
                                }
                                className="flex h-10 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                            >
                                <option value="ALL">All Appointment Statuses</option>
                                <option value="BOOKED">Booked</option>
                                <option value="CONFIRMED">Confirmed</option>
                                <option value="CHECKED_IN">Checked-in</option>
                                <option value="COMPLETED">Completed</option>
                                <option value="CANCELLED">Cancelled</option>
                            </select>
                        ) : (
                            <select
                                aria-label="Filter bills by payment status"
                                value={paymentStatus}
                                onChange={(e) => setPaymentStatus(e.target.value as "ALL" | PaymentStatus)}
                                className="flex h-10 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                            >
                                <option value="ALL">All Payment Statuses</option>
                                <option value="UNPAID">Unpaid</option>
                                <option value="PARTIALLY_PAID">Partially Paid</option>
                                <option value="PAID">Paid</option>
                            </select>
                        )}

                        <div className="flex items-center">
                            {hasFilters && (
                                <Button type="button" variant="ghost" size="sm" onClick={resetFilters} className="gap-1">
                                    <X className="h-4 w-4" />
                                    Clear filters
                                </Button>
                            )}
                        </div>
                    </div>
                </CardHeader>

                <CardContent>
                    {reportTab === "APPOINTMENTS" ? (
                        <div className="overflow-x-auto">
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>Date &amp; Time</TableHead>
                                        <TableHead>Patient</TableHead>
                                        <TableHead>Doctor</TableHead>
                                        <TableHead>Department</TableHead>
                                        <TableHead>Status</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {filteredAppointments.length === 0 ? (
                                        <TableRow>
                                            <TableCell colSpan={5}>
                                                {recentAppointments.length > 0 && hasFilters ? (
                                                    <EmptyState
                                                        message="No appointments match your current search or status filter."
                                                        description="Clear the search term or switch back to All Appointment Statuses."
                                                        actionLabel="Reset filters"
                                                        onAction={resetFilters}
                                                    />
                                                ) : (
                                                    <EmptyState
                                                        message="No appointments booked yet."
                                                        description="Schedule an OPD appointment to start tracking consultations and check-ins."
                                                        actionLabel="Book an appointment"
                                                        actionHref="/appointments"
                                                    />
                                                )}
                                            </TableCell>
                                        </TableRow>
                                    ) : (
                                        filteredAppointments.map((appt) => (
                                            <TableRow key={appt.id}>
                                                <TableCell className="whitespace-nowrap">
                                                    {new Date(appt.dateTime).toLocaleString()}
                                                </TableCell>
                                                <TableCell className="font-medium">
                                                    <Link
                                                        href={`/patients/${appt.patient.id}`}
                                                        className="text-sky-700 hover:underline"
                                                    >
                                                        {appt.patient.fullName}
                                                    </Link>{" "}
                                                    <span className="text-xs text-slate-500">({appt.patient.uhid})</span>
                                                </TableCell>
                                                <TableCell>{appt.doctor.name}</TableCell>
                                                <TableCell>{appt.department}</TableCell>
                                                <TableCell>
                                                    <Badge variant="outline">{appt.status}</Badge>
                                                </TableCell>
                                            </TableRow>
                                        ))
                                    )}
                                </TableBody>
                            </Table>
                        </div>
                    ) : (
                        <div className="overflow-x-auto">
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>Bill #</TableHead>
                                        <TableHead>Patient</TableHead>
                                        <TableHead className="text-right">Total</TableHead>
                                        <TableHead className="text-right">Paid</TableHead>
                                        <TableHead className="text-right">Balance Due</TableHead>
                                        <TableHead>Status</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {filteredBills.length === 0 ? (
                                        <TableRow>
                                            <TableCell colSpan={6}>
                                                {recentBills.length > 0 && hasFilters ? (
                                                    <EmptyState
                                                        message="No billing records match your current search or payment status filter."
                                                        description="Clear the search term or switch back to All Payment Statuses."
                                                        actionLabel="Reset filters"
                                                        onAction={resetFilters}
                                                    />
                                                ) : (
                                                    <EmptyState
                                                        message="No billing records created yet."
                                                        description="Create an itemized bill to track charges, payments, and pending dues."
                                                        actionLabel="Go to Billing"
                                                        actionHref="/billing"
                                                    />
                                                )}
                                            </TableCell>
                                        </TableRow>
                                    ) : (
                                        filteredBills.map((bill) => (
                                            <TableRow key={bill.id}>
                                                <TableCell className="font-medium">{bill.billNumber}</TableCell>
                                                <TableCell>
                                                    <Link
                                                        href={`/patients/${bill.patient.id}`}
                                                        className="text-sky-700 hover:underline"
                                                    >
                                                        {bill.patient.fullName}
                                                    </Link>{" "}
                                                    <span className="text-xs text-slate-500">({bill.patient.uhid})</span>
                                                </TableCell>
                                                <TableCell className="text-right">
                                                    {formatPaise(bill.totalPaise)}
                                                </TableCell>
                                                <TableCell className="text-right text-emerald-700">
                                                    {formatPaise(bill.paidPaise)}
                                                </TableCell>
                                                <TableCell className="text-right font-semibold text-rose-700">
                                                    {formatPaise(bill.balancePaise)}
                                                </TableCell>
                                                <TableCell>
                                                    <Badge variant="outline">{bill.paymentStatus}</Badge>
                                                </TableCell>
                                            </TableRow>
                                        ))
                                    )}
                                </TableBody>
                            </Table>
                        </div>
                    )}
                </CardContent>
            </Card>
        </div>
    );
}
