"use client";

import { useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import type { Admission, Bed, Bill, Discharge, Doctor, Patient, UserRole, Ward } from "@prisma/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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
import { EmptyState, focusElementById } from "@/components/empty-state";
import { createDischargeSchema } from "@/lib/validators/discharge";

export type ActiveAdmissionForDischarge = Admission & {
    patient: Pick<Patient, "id" | "uhid" | "fullName" | "phone"> & {
        bills: Array<
            Pick<Bill, "id" | "billNumber" | "totalPaise" | "paidPaise" | "balancePaise" | "paymentStatus">
        >;
    };
    doctor: Pick<Doctor, "id" | "name" | "department">;
    ward: Pick<Ward, "id" | "name">;
    bed: Pick<Bed, "id" | "bedNumber">;
};

export type DischargeRecordWithRelations = Discharge & {
    admission: {
        id: string;
        admittedAt: Date;
        patient: Pick<Patient, "id" | "uhid" | "fullName" | "phone">;
        doctor: Pick<Doctor, "id" | "name" | "department">;
        ward: Pick<Ward, "id" | "name">;
        bed: Pick<Bed, "id" | "bedNumber">;
        bills: Array<
            Pick<Bill, "id" | "billNumber" | "totalPaise" | "paidPaise" | "balancePaise" | "paymentStatus">
        >;
    };
};

interface DischargeManagerProps {
    initialActiveAdmissions: ActiveAdmissionForDischarge[];
    initialDischarges: DischargeRecordWithRelations[];
    role: UserRole;
}

export function DischargeManager({
    initialActiveAdmissions,
    initialDischarges,
    role,
}: DischargeManagerProps) {
    const [activeAdmissions, setActiveAdmissions] =
        useState<ActiveAdmissionForDischarge[]>(initialActiveAdmissions);
    const [discharges, setDischarges] = useState<DischargeRecordWithRelations[]>(initialDischarges);
    const [selectedAdmissionId, setSelectedAdmissionId] = useState(
        initialActiveAdmissions[0]?.id ?? ""
    );

    const [form, setForm] = useState({
        dischargeAt: "",
        diagnosis: "",
        summary: "",
        advice: "",
        followUp: "",
        adminOverride: false,
        overrideReason: "",
    });
    const [submitting, setSubmitting] = useState(false);
    const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(
        null
    );

    const canDischarge = role === "ADMIN" || role === "RECEPTION" || role === "DOCTOR";
    const isAdmin = role === "ADMIN";

    const selectedAdmission = useMemo(() => {
        return activeAdmissions.find((a) => a.id === selectedAdmissionId) ?? activeAdmissions[0] ?? null;
    }, [activeAdmissions, selectedAdmissionId]);

    const billingSummary = useMemo(() => {
        if (!selectedAdmission) {
            return { totalPaise: 0, paidPaise: 0, balancePaise: 0, bills: [] };
        }
        const bills = selectedAdmission.patient.bills;
        return {
            bills,
            totalPaise: bills.reduce((sum, b) => sum + b.totalPaise, 0),
            paidPaise: bills.reduce((sum, b) => sum + b.paidPaise, 0),
            balancePaise: bills.reduce((sum, b) => sum + b.balancePaise, 0),
        };
    }, [selectedAdmission]);

    const hasPendingBalance = billingSummary.balancePaise > 0;

    async function handleDischarge(e: FormEvent<HTMLFormElement>) {
        e.preventDefault();
        if (!selectedAdmission) return;
        setFeedback(null);

        const parsed = createDischargeSchema.safeParse({
            admissionId: selectedAdmission.id,
            dischargeAt: form.dischargeAt,
            diagnosis: form.diagnosis,
            summary: form.summary,
            advice: form.advice,
            followUp: form.followUp,
            adminOverride: hasPendingBalance && isAdmin ? form.adminOverride : false,
            overrideReason:
                hasPendingBalance && isAdmin && form.adminOverride ? form.overrideReason : "",
        });

        if (!parsed.success) {
            setFeedback({
                type: "error",
                text: parsed.error.issues[0]?.message ?? "Please fill in all required discharge fields",
            });
            return;
        }

        if (parsed.data.dischargeAt && Number.isNaN(new Date(parsed.data.dischargeAt).getTime())) {
            setFeedback({ type: "error", text: "Invalid discharge date and time" });
            return;
        }

        setSubmitting(true);

        try {
            const res = await fetch("/api/discharge", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(parsed.data),
            });

            const data = await res.json();
            if (!res.ok) {
                setFeedback({ type: "error", text: data.error ?? "Discharge failed" });
                setSubmitting(false);
                return;
            }

            const remaining = activeAdmissions.filter((a) => a.id !== selectedAdmission.id);
            setActiveAdmissions(remaining);
            setSelectedAdmissionId(remaining[0]?.id ?? "");
            setDischarges((prev) => [data.discharge, ...prev]);
            setForm({
                dischargeAt: "",
                diagnosis: "",
                summary: "",
                advice: "",
                followUp: "",
                adminOverride: false,
                overrideReason: "",
            });
            setFeedback({
                type: "success",
                text: `Discharged ${selectedAdmission.patient.fullName} and released Bed ${selectedAdmission.bed.bedNumber} to Available`,
            });
        } catch {
            setFeedback({ type: "error", text: "Network error while processing discharge" });
        } finally {
            setSubmitting(false);
        }
    }

    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
                    Patient Discharge & Bed Release
                </h1>
                <p className="text-sm text-slate-600">
                    Verify final bill settlement, record discharge summary and follow-up advice, and release
                    the inpatient bed.
                </p>
            </div>

            {feedback && (
                <div
                    role={feedback.type === "error" ? "alert" : "status"}
                    className={`rounded-md border px-4 py-3 text-sm ${feedback.type === "success"
                        ? "border-emerald-200 bg-emerald-50 text-emerald-800"
                        : "border-red-200 bg-red-50 text-red-800"
                        }`}
                >
                    {feedback.text}
                </div>
            )}

            {canDischarge && (
                <Card>
                    <CardHeader>
                        <CardTitle>Initiate IPD Discharge</CardTitle>
                        <CardDescription>
                            Discharge is blocked when dues remain unless an Admin records a documented override.
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-6">
                        {activeAdmissions.length === 0 ? (
                            <EmptyState
                                message="No active inpatients awaiting discharge."
                                description="Admit a patient to an available ward bed first before initiating IPD discharge."
                                actionLabel="Go to IPD Admissions"
                                actionHref="/admissions"
                                className="py-4"
                            />
                        ) : (
                            <>
                                <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                                    <div className="space-y-1.5">
                                        <Label htmlFor="discharge-admission">Select Active Inpatient *</Label>
                                        <select
                                            id="discharge-admission"
                                            value={selectedAdmission?.id ?? ""}
                                            onChange={(e) => {
                                                setSelectedAdmissionId(e.target.value);
                                                setForm((prev) => ({
                                                    ...prev,
                                                    adminOverride: false,
                                                    overrideReason: "",
                                                }));
                                            }}
                                            className="flex h-10 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                                        >
                                            {activeAdmissions.map((adm) => (
                                                <option key={adm.id} value={adm.id}>
                                                    {adm.patient.uhid} — {adm.patient.fullName} ({adm.ward.name} / Bed{" "}
                                                    {adm.bed.bedNumber})
                                                </option>
                                            ))}
                                        </select>
                                    </div>

                                    {selectedAdmission && (
                                        <div className="rounded-lg border bg-slate-50 p-4 text-sm">
                                            <div className="flex items-center justify-between">
                                                <span className="font-semibold text-slate-900">Final Bill Summary</span>
                                                <Badge
                                                    variant="outline"
                                                    className={
                                                        hasPendingBalance
                                                            ? "border-rose-200 bg-rose-50 text-rose-700"
                                                            : "border-emerald-200 bg-emerald-50 text-emerald-700"
                                                    }
                                                >
                                                    {hasPendingBalance ? "Pending Dues" : "Cleared"}
                                                </Badge>
                                            </div>
                                            <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-3">
                                                <div>
                                                    <p className="text-xs text-slate-500">Billed</p>
                                                    <p className="font-medium">{formatPaise(billingSummary.totalPaise)}</p>
                                                </div>
                                                <div>
                                                    <p className="text-xs text-slate-500">Paid</p>
                                                    <p className="font-medium text-emerald-700">
                                                        {formatPaise(billingSummary.paidPaise)}
                                                    </p>
                                                </div>
                                                <div>
                                                    <p className="text-xs text-slate-500">Outstanding</p>
                                                    <p className="font-semibold text-rose-700">
                                                        {formatPaise(billingSummary.balancePaise)}
                                                    </p>
                                                </div>
                                            </div>
                                            {hasPendingBalance && (
                                                <p className="mt-2 text-xs text-rose-700">
                                                    Settle remaining dues in{" "}
                                                    <Link href="/billing" className="font-medium underline">
                                                        Billing & Payments
                                                    </Link>{" "}
                                                    {isAdmin
                                                        ? "or enable Admin Override below with an audit reason."
                                                        : "before finalizing discharge."}
                                                </p>
                                            )}
                                        </div>
                                    )}
                                </div>

                                <form noValidate onSubmit={handleDischarge} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                    <div className="space-y-1.5">
                                        <Label htmlFor="discharge-diagnosis">Final Diagnosis *</Label>
                                        <Input
                                            id="discharge-diagnosis"
                                            required
                                            value={form.diagnosis}
                                            onChange={(e) => setForm({ ...form, diagnosis: e.target.value })}
                                            placeholder="Community-acquired pneumonia, resolved"
                                        />
                                    </div>

                                    <div className="space-y-1.5">
                                        <Label htmlFor="discharge-at">Discharge Date & Time (Optional)</Label>
                                        <Input
                                            id="discharge-at"
                                            type="datetime-local"
                                            value={form.dischargeAt}
                                            onChange={(e) => setForm({ ...form, dischargeAt: e.target.value })}
                                        />
                                    </div>

                                    <div className="space-y-1.5 sm:col-span-2">
                                        <Label htmlFor="discharge-summary">Hospital Course & Discharge Summary *</Label>
                                        <textarea
                                            id="discharge-summary"
                                            rows={3}
                                            required
                                            value={form.summary}
                                            onChange={(e) => setForm({ ...form, summary: e.target.value })}
                                            placeholder="Patient responded well to IV antibiotics, afebrile for 48 hours, stable vitals at discharge."
                                            className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                                        />
                                    </div>

                                    <div className="space-y-1.5">
                                        <Label htmlFor="discharge-advice">Discharge Medications & Advice *</Label>
                                        <Input
                                            id="discharge-advice"
                                            required
                                            value={form.advice}
                                            onChange={(e) => setForm({ ...form, advice: e.target.value })}
                                            placeholder="Complete oral antibiotic course for 5 days; adequate hydration"
                                        />
                                    </div>

                                    <div className="space-y-1.5">
                                        <Label htmlFor="discharge-followup">Follow-up Schedule</Label>
                                        <Input
                                            id="discharge-followup"
                                            value={form.followUp}
                                            onChange={(e) => setForm({ ...form, followUp: e.target.value })}
                                            placeholder="OPD review after 7 days"
                                        />
                                    </div>

                                    {hasPendingBalance && isAdmin && (
                                        <div className="space-y-3 rounded-lg border border-amber-200 bg-amber-50/70 p-4 sm:col-span-2">
                                            <label className="flex items-center gap-2 text-sm font-medium text-amber-950">
                                                <input
                                                    type="checkbox"
                                                    checked={form.adminOverride}
                                                    onChange={(e) =>
                                                        setForm({
                                                            ...form,
                                                            adminOverride: e.target.checked,
                                                            overrideReason: e.target.checked ? form.overrideReason : "",
                                                        })
                                                    }
                                                    className="h-4 w-4 rounded border-amber-400"
                                                />
                                                Admin Override: Allow discharge with unpaid balance (logged to AuditLog)
                                            </label>

                                            {form.adminOverride && (
                                                <div className="space-y-1">
                                                    <Label htmlFor="override-reason">Audit Override Reason *</Label>
                                                    <Input
                                                        id="override-reason"
                                                        required
                                                        minLength={5}
                                                        value={form.overrideReason}
                                                        onChange={(e) =>
                                                            setForm({ ...form, overrideReason: e.target.value })
                                                        }
                                                        placeholder="Approved TPA/insurance settlement pending post-discharge"
                                                    />
                                                </div>
                                            )}
                                        </div>
                                    )}

                                    <div className="sm:col-span-2">
                                        <Button type="submit" disabled={submitting || !selectedAdmission}>
                                            {submitting ? "Finalizing Discharge..." : "Finalize Discharge & Release Bed"}
                                        </Button>
                                    </div>
                                </form>
                            </>
                        )}
                    </CardContent>
                </Card>
            )}

            <Card>
                <CardHeader>
                    <CardTitle>Completed Discharges ({discharges.length})</CardTitle>
                </CardHeader>
                <CardContent>
                    <div className="overflow-x-auto">
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Discharged At</TableHead>
                                    <TableHead>Patient</TableHead>
                                    <TableHead>Ward / Released Bed</TableHead>
                                    <TableHead>Final Diagnosis</TableHead>
                                    <TableHead>Follow-up</TableHead>
                                    <TableHead>Status & Audit</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {discharges.length === 0 ? (
                                    <TableRow>
                                        <TableCell colSpan={6}>
                                            {activeAdmissions.length > 0 && canDischarge ? (
                                                <EmptyState
                                                    message="No patients discharged yet."
                                                    description="Select an active inpatient above and complete the discharge summary to release their bed."
                                                    actionLabel="Go to discharge form"
                                                    onAction={() => focusElementById("discharge-diagnosis")}
                                                />
                                            ) : (
                                                <EmptyState
                                                    message="No patients discharged yet."
                                                    description="Completed IPD discharges and released beds will appear here once an inpatient stay is finalized."
                                                    actionLabel="View IPD Admissions"
                                                    actionHref="/admissions"
                                                />
                                            )}
                                        </TableCell>
                                    </TableRow>
                                ) : (
                                    discharges.map((d) => (
                                        <TableRow key={d.id}>
                                            <TableCell className="whitespace-nowrap">
                                                {new Date(d.dischargeAt).toLocaleString()}
                                            </TableCell>
                                            <TableCell className="font-medium">
                                                {d.admission.patient.fullName}{" "}
                                                <span className="text-xs text-slate-500">
                                                    ({d.admission.patient.uhid})
                                                </span>
                                            </TableCell>
                                            <TableCell>
                                                {d.admission.ward.name} — Bed {d.admission.bed.bedNumber}
                                            </TableCell>
                                            <TableCell>{d.diagnosis}</TableCell>
                                            <TableCell>{d.followUp || "—"}</TableCell>
                                            <TableCell>
                                                <Badge
                                                    variant={d.overrideReason ? "outline" : "secondary"}
                                                    className={
                                                        d.overrideReason
                                                            ? "border-amber-300 bg-amber-50 text-amber-900"
                                                            : undefined
                                                    }
                                                >
                                                    {d.overrideReason ? "ADMIN OVERRIDE" : d.finalStatus}
                                                </Badge>
                                                {d.overrideReason && (
                                                    <p className="mt-1 text-xs text-amber-800">
                                                        Reason: {d.overrideReason}
                                                    </p>
                                                )}
                                            </TableCell>
                                        </TableRow>
                                    ))
                                )}
                            </TableBody>
                        </Table>
                    </div>
                </CardContent>
            </Card>
        </div>
    );
}
