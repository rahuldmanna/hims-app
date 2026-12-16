"use client";

import Link from "next/link";
import type {
    Admission,
    Appointment,
    Bed,
    Bill,
    BillItem,
    Consultation,
    Discharge,
    Doctor,
    Patient,
    Payment,
    Ward,
} from "@prisma/client";
import { ArrowLeft } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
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

export type PatientProfileData = Patient & {
    appointments: Array<
        Appointment & {
            doctor: Pick<Doctor, "name" | "department" | "speciality">;
            consultation: Consultation | null;
        }
    >;
    admissions: Array<
        Admission & {
            doctor: Pick<Doctor, "name" | "department">;
            ward: Pick<Ward, "name">;
            bed: Pick<Bed, "bedNumber">;
            discharge: Discharge | null;
        }
    >;
    bills: Array<
        Bill & {
            items: BillItem[];
            payments: Payment[];
        }
    >;
};

interface PatientProfileViewProps {
    patient: PatientProfileData;
}

export function PatientProfileView({ patient }: PatientProfileViewProps) {
    const totalBilledPaise = patient.bills.reduce((sum, b) => sum + b.totalPaise, 0);
    const totalPaidPaise = patient.bills.reduce((sum, b) => sum + b.paidPaise, 0);
    const totalDuePaise = patient.bills.reduce((sum, b) => sum + b.balancePaise, 0);

    return (
        <div className="space-y-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                    <div className="mb-1">
                        <div className="mb-1">
                            <Link
                                href="/patients"
                                className="-ml-2 inline-flex h-8 items-center gap-1.5 rounded-md px-2.5 text-sm font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                            >
                                <ArrowLeft className="h-4 w-4" />
                                Back to Patients
                            </Link>
                        </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-2.5">
                        <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
                            {patient.fullName}
                        </h1>
                        <Badge variant="outline">{patient.uhid}</Badge>
                    </div>
                    <p className="text-sm text-slate-600">
                        {patient.age !== null ? `${patient.age} years` : "Age not recorded"} · {patient.gender} ·
                        Phone: {patient.phone}
                        {patient.email ? ` · ${patient.email}` : ""}
                    </p>
                </div>

                <div className="flex flex-wrap gap-2">
                    <div className="flex flex-wrap gap-2">
                        <Link
                            href="/appointments"
                            className="inline-flex h-8 items-center rounded-md border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                            Book Appointment
                        </Link>
                        <Link
                            href="/admissions"
                            className="inline-flex h-8 items-center rounded-md border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                            IPD Admission
                        </Link>
                        <Link
                            href="/billing"
                            className="inline-flex h-8 items-center rounded-md border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                            Billing
                        </Link>
                    </div>
                    <div className="flex flex-wrap gap-2">
                        <Link
                            href="/appointments"
                            className="inline-flex h-8 items-center rounded-md border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                            Book Appointment
                        </Link>
                        <Link
                            href="/admissions"
                            className="inline-flex h-8 items-center rounded-md border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                            IPD Admission
                        </Link>
                        <Link
                            href="/billing"
                            className="inline-flex h-8 items-center rounded-md border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                            Billing
                        </Link>
                    </div>
                    <div className="flex flex-wrap gap-2">
                        <Link
                            href="/appointments"
                            className="inline-flex h-8 items-center rounded-md border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                            Book Appointment
                        </Link>
                        <Link
                            href="/admissions"
                            className="inline-flex h-8 items-center rounded-md border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                            IPD Admission
                        </Link>
                        <Link
                            href="/billing"
                            className="inline-flex h-8 items-center rounded-md border border-slate-300 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50"
                        >
                            Billing
                        </Link>
                    </div>
                </div>
            </div>

            {/* Demographics & Financial Summary */}
            <div className="grid gap-4 lg:grid-cols-3">
                <Card className="lg:col-span-2">
                    <CardHeader>
                        <CardTitle>Demographics & Emergency Contact</CardTitle>
                    </CardHeader>
                    <CardContent className="grid gap-3 text-sm sm:grid-cols-2">
                        <div>
                            <p className="text-xs text-slate-500">Address</p>
                            <p className="font-medium text-slate-900">{patient.address}</p>
                        </div>
                        <div>
                            <p className="text-xs text-slate-500">Date of Birth</p>
                            <p className="font-medium text-slate-900">
                                {patient.dateOfBirth
                                    ? new Date(patient.dateOfBirth).toLocaleDateString()
                                    : "Not specified"}
                            </p>
                        </div>
                        <div>
                            <p className="text-xs text-slate-500">Emergency Contact</p>
                            <p className="font-medium text-slate-900">
                                {patient.emergencyContactName} ({patient.emergencyContactPhone})
                            </p>
                        </div>
                        <div>
                            <p className="text-xs text-slate-500">Registered On</p>
                            <p className="font-medium text-slate-900">
                                {new Date(patient.createdAt).toLocaleDateString()}
                            </p>
                        </div>
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader>
                        <CardTitle>Billing Snapshot</CardTitle>
                        <CardDescription>{patient.bills.length} total bill(s)</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-2 text-sm">
                        <div className="flex justify-between">
                            <span className="text-slate-600">Total Billed</span>
                            <span className="font-medium">{formatPaise(totalBilledPaise)}</span>
                        </div>
                        <div className="flex justify-between">
                            <span className="text-slate-600">Total Paid</span>
                            <span className="font-medium text-emerald-700">{formatPaise(totalPaidPaise)}</span>
                        </div>
                        <div className="flex justify-between border-t pt-2 font-semibold">
                            <span>Pending Balance</span>
                            <span className={totalDuePaise > 0 ? "text-rose-700" : "text-emerald-700"}>
                                {formatPaise(totalDuePaise)}
                            </span>
                        </div>
                    </CardContent>
                </Card>
            </div>

            {/* Appointment & Consultation History */}
            <Card>
                <CardHeader>
                    <CardTitle>Appointments & Consultations ({patient.appointments.length})</CardTitle>
                    <CardDescription>Outpatient visits, status history, and recorded diagnoses.</CardDescription>
                </CardHeader>
                <CardContent>
                    <div className="overflow-x-auto">
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Date & Time</TableHead>
                                    <TableHead>Doctor & Dept</TableHead>
                                    <TableHead>Reason</TableHead>
                                    <TableHead>Consultation / Diagnosis</TableHead>
                                    <TableHead>Status</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {patient.appointments.length === 0 ? (
                                    <TableRow>
                                        <TableCell colSpan={5}>
                                            <EmptyState
                                                message="No appointments recorded for this patient yet."
                                                description="Schedule an OPD visit to record symptoms, diagnosis, and prescriptions."
                                                actionLabel="Book Appointment"
                                                actionHref="/appointments"
                                                className="py-6"
                                            />
                                        </TableCell>
                                    </TableRow>
                                ) : (
                                    patient.appointments.map((appt) => (
                                        <TableRow key={appt.id}>
                                            <TableCell className="whitespace-nowrap">
                                                {new Date(appt.dateTime).toLocaleString()}
                                            </TableCell>
                                            <TableCell>
                                                <div className="font-medium">{appt.doctor.name}</div>
                                                <div className="text-xs text-slate-500">{appt.department}</div>
                                            </TableCell>
                                            <TableCell>{appt.reason}</TableCell>
                                            <TableCell>
                                                {appt.consultation ? (
                                                    <div className="space-y-0.5 text-xs">
                                                        <div className="font-medium text-slate-900">
                                                            Dx: {appt.consultation.diagnosis}
                                                        </div>
                                                        <div className="text-slate-600">
                                                            Rx: {appt.consultation.prescription}
                                                        </div>
                                                    </div>
                                                ) : (
                                                    <span className="text-xs text-slate-400">No consultation yet</span>
                                                )}
                                            </TableCell>
                                            <TableCell>
                                                <Badge variant="outline">{appt.status}</Badge>
                                            </TableCell>
                                        </TableRow>
                                    ))
                                )}
                            </TableBody>
                        </Table>
                    </div>
                </CardContent>
            </Card>

            {/* Admission & Discharge History */}
            <Card>
                <CardHeader>
                    <CardTitle>IPD Admissions & Discharges ({patient.admissions.length})</CardTitle>
                    <CardDescription>Ward/bed allocations, stay duration, and discharge outcomes.</CardDescription>
                </CardHeader>
                <CardContent>
                    <div className="overflow-x-auto">
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Admitted At</TableHead>
                                    <TableHead>Ward / Bed</TableHead>
                                    <TableHead>Attending Doctor</TableHead>
                                    <TableHead>Discharge Summary</TableHead>
                                    <TableHead>Status</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {patient.admissions.length === 0 ? (
                                    <TableRow>
                                        <TableCell colSpan={5}>
                                            <EmptyState
                                                message="No IPD admissions recorded for this patient yet."
                                                description="Admit this patient to an available ward bed when inpatient care is needed."
                                                actionLabel="Go to IPD Admissions"
                                                actionHref="/admissions"
                                                className="py-6"
                                            />
                                        </TableCell>
                                    </TableRow>
                                ) : (
                                    patient.admissions.map((adm) => (
                                        <TableRow key={adm.id}>
                                            <TableCell className="whitespace-nowrap">
                                                {new Date(adm.admittedAt).toLocaleString()}
                                            </TableCell>
                                            <TableCell>
                                                {adm.ward.name} — Bed {adm.bed.bedNumber}
                                            </TableCell>
                                            <TableCell>{adm.doctor.name}</TableCell>
                                            <TableCell>
                                                {adm.discharge ? (
                                                    <div className="space-y-0.5 text-xs">
                                                        <div className="font-medium text-slate-900">
                                                            Discharged {new Date(adm.discharge.dischargeAt).toLocaleDateString()} —{" "}
                                                            {adm.discharge.diagnosis}
                                                        </div>
                                                        <div className="text-slate-600">{adm.discharge.summary}</div>
                                                    </div>
                                                ) : (
                                                    <span className="text-xs text-slate-400">Active inpatient stay</span>
                                                )}
                                            </TableCell>
                                            <TableCell>
                                                <Badge variant={adm.status === "ADMITTED" ? "default" : "secondary"}>
                                                    {adm.status}
                                                </Badge>
                                            </TableCell>
                                        </TableRow>
                                    ))
                                )}
                            </TableBody>
                        </Table>
                    </div>
                </CardContent>
            </Card>

            {/* Billing & Payment History */}
            <Card>
                <CardHeader>
                    <CardTitle>Bills & Payments ({patient.bills.length})</CardTitle>
                    <CardDescription>Itemized invoices, recorded payments, and remaining dues.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                    {patient.bills.length === 0 ? (
                        <EmptyState
                            message="No bills generated for this patient yet."
                            description="Open a billing ledger to add charges and record payments for this patient."
                            actionLabel="Go to Billing"
                            actionHref="/billing"
                            className="py-4"
                        />
                    ) : (
                        patient.bills.map((bill) => (
                            <div key={bill.id} className="rounded-lg border p-4 space-y-3">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div>
                                        <span className="font-semibold text-slate-900">{bill.billNumber}</span>
                                        <span className="ml-2 text-xs text-slate-500">
                                            Created {new Date(bill.createdAt).toLocaleDateString()}
                                        </span>
                                    </div>
                                    <Badge variant="outline">{bill.paymentStatus}</Badge>
                                </div>

                                <div className="grid gap-2 text-xs sm:grid-cols-4">
                                    <div>
                                        <span className="text-slate-500">Total: </span>
                                        <span className="font-medium">{formatPaise(bill.totalPaise)}</span>
                                    </div>
                                    <div>
                                        <span className="text-slate-500">Paid: </span>
                                        <span className="font-medium text-emerald-700">
                                            {formatPaise(bill.paidPaise)}
                                        </span>
                                    </div>
                                    <div>
                                        <span className="text-slate-500">Balance Due: </span>
                                        <span className="font-semibold text-rose-700">
                                            {formatPaise(bill.balancePaise)}
                                        </span>
                                    </div>
                                    <div>
                                        <span className="text-slate-500">Line Items / Payments: </span>
                                        <span className="font-medium">
                                            {bill.items.length} items · {bill.payments.length} payments
                                        </span>
                                    </div>
                                </div>
                            </div>
                        ))
                    )}
                </CardContent>
            </Card>
        </div>
    );
}
