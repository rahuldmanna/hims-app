"use client";

import { useMemo, useState, type FormEvent } from "react";
import type { Admission, AdmissionStatus, Bed, Doctor, Patient, UserRole, Ward } from "@prisma/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { EmptyState, focusElementById } from "@/components/empty-state";
import { createAdmissionSchema } from "@/lib/validators/admission";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";

export type AdmissionWithRelations = Admission & {
    patient: Pick<Patient, "id" | "uhid" | "fullName" | "phone" | "gender" | "age">;
    doctor: Pick<Doctor, "id" | "name" | "department" | "speciality">;
    ward: Pick<Ward, "id" | "name" | "floor" | "wardType">;
    bed: Pick<Bed, "id" | "bedNumber" | "bedType" | "status">;
};

export type AvailableBedOption = Pick<Bed, "id" | "bedNumber" | "bedType" | "wardId"> & {
    ward: Pick<Ward, "id" | "name" | "wardType">;
};

interface AdmissionsManagerProps {
    initialAdmissions: AdmissionWithRelations[];
    patients: Pick<Patient, "id" | "uhid" | "fullName">[];
    doctors: Pick<Doctor, "id" | "name" | "department" | "speciality">[];
    initialAvailableBeds: AvailableBedOption[];
    role: UserRole;
}

export function AdmissionsManager({
    initialAdmissions,
    patients,
    doctors,
    initialAvailableBeds,
    role,
}: AdmissionsManagerProps) {
    const [admissions, setAdmissions] = useState<AdmissionWithRelations[]>(initialAdmissions);
    const [availableBeds, setAvailableBeds] = useState<AvailableBedOption[]>(initialAvailableBeds);

    const [patientId, setPatientId] = useState(patients[0]?.id ?? "");
    const [doctorId, setDoctorId] = useState(doctors[0]?.id ?? "");
    const [department, setDepartment] = useState(doctors[0]?.department ?? "");
    const [bedId, setBedId] = useState(initialAvailableBeds[0]?.id ?? "");
    const [admittedAt, setAdmittedAt] = useState("");
    const [reason, setReason] = useState("");
    const [submitting, setSubmitting] = useState(false);

    const [statusFilter, setStatusFilter] = useState<"ALL" | AdmissionStatus>("ADMITTED");
    const [searchQuery, setSearchQuery] = useState("");
    const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(
        null
    );

    const canAdmit = role === "ADMIN" || role === "RECEPTION" || role === "DOCTOR";

    const activePatientIds = useMemo(() => {
        return new Set(
            admissions.filter((a) => a.status === "ADMITTED").map((a) => a.patientId)
        );
    }, [admissions]);

    const eligiblePatients = useMemo(() => {
        return patients.filter((p) => !activePatientIds.has(p.id));
    }, [patients, activePatientIds]);

    const hasActiveFilters = searchQuery.trim().length > 0 || statusFilter !== "ALL";

    function clearFilters() {
        setSearchQuery("");
        setStatusFilter("ALL");
    }

    const visibleAdmissions = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return admissions.filter((item) => {
            const matchesStatus = statusFilter === "ALL" || item.status === statusFilter;
            const matchesQuery =
                !q ||
                item.patient.fullName.toLowerCase().includes(q) ||
                item.patient.uhid.toLowerCase().includes(q) ||
                item.doctor.name.toLowerCase().includes(q) ||
                item.ward.name.toLowerCase().includes(q) ||
                item.bed.bedNumber.toLowerCase().includes(q);
            return matchesStatus && matchesQuery;
        });
    }, [admissions, statusFilter, searchQuery]);

    function handleDoctorChange(nextDoctorId: string) {
        setDoctorId(nextDoctorId);
        const doc = doctors.find((d) => d.id === nextDoctorId);
        if (doc) {
            setDepartment(doc.department);
        }
    }

    async function handleSubmit(e: FormEvent<HTMLFormElement>) {
        e.preventDefault();
        setFeedback(null);

        const parsed = createAdmissionSchema.safeParse({
            patientId,
            doctorId,
            bedId,
            department,
            reason,
            admittedAt,
        });

        if (!parsed.success) {
            setFeedback({
                type: "error",
                text: parsed.error.issues[0]?.message ?? "Please fill in all required admission fields",
            });
            return;
        }

        if (parsed.data.admittedAt && Number.isNaN(new Date(parsed.data.admittedAt).getTime())) {
            setFeedback({ type: "error", text: "Invalid admission date and time" });
            return;
        }

        setSubmitting(true);

        try {
            const res = await fetch("/api/admissions", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(parsed.data),
            });

            const data = await res.json();
            if (!res.ok) {
                setFeedback({ type: "error", text: data.error ?? "Failed to admit patient" });
                setSubmitting(false);
                return;
            }

            const created: AdmissionWithRelations = data.admission;
            setAdmissions((prev) => [created, ...prev]);

            const remainingBeds = availableBeds.filter((b) => b.id !== created.bedId);
            setAvailableBeds(remainingBeds);
            setBedId(remainingBeds[0]?.id ?? "");

            const remainingPatients = eligiblePatients.filter((p) => p.id !== created.patientId);
            setPatientId(remainingPatients[0]?.id ?? "");

            setAdmittedAt("");
            setReason("");
            setFeedback({
                type: "success",
                text: `Admitted ${created.patient.fullName} (${created.patient.uhid}) to ${created.ward.name} — Bed ${created.bed.bedNumber}`,
            });
        } catch {
            setFeedback({ type: "error", text: "Network error while creating admission" });
        } finally {
            setSubmitting(false);
        }
    }

    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
                    IPD Admissions & Inpatient Roster
                </h1>
                <p className="text-sm text-slate-600">
                    Admit patients to an available ward bed and monitor active and discharged inpatients.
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

            {canAdmit && (
                <Card>
                    <CardHeader>
                        <CardTitle>New IPD Admission</CardTitle>
                        <CardDescription>
                            Assign an available bed and attending doctor. Occupied beds cannot be selected.
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        <form noValidate onSubmit={handleSubmit} className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                            <div className="space-y-1.5">
                                <Label htmlFor="adm-patient">Patient *</Label>
                                <select
                                    id="adm-patient"
                                    required
                                    value={patientId}
                                    onChange={(e) => setPatientId(e.target.value)}
                                    className="flex h-10 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                                >
                                    {eligiblePatients.length === 0 && (
                                        <option value="">No un-admitted patients available</option>
                                    )}
                                    {eligiblePatients.map((p) => (
                                        <option key={p.id} value={p.id}>
                                            {p.uhid} — {p.fullName}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div className="space-y-1.5">
                                <Label htmlFor="adm-doctor">Attending Doctor *</Label>
                                <select
                                    id="adm-doctor"
                                    required
                                    value={doctorId}
                                    onChange={(e) => handleDoctorChange(e.target.value)}
                                    className="flex h-10 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                                >
                                    {doctors.length === 0 && <option value="">No active doctors</option>}
                                    {doctors.map((d) => (
                                        <option key={d.id} value={d.id}>
                                            {d.name} ({d.speciality})
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div className="space-y-1.5">
                                <Label htmlFor="adm-department">Department *</Label>
                                <Input
                                    id="adm-department"
                                    required
                                    value={department}
                                    onChange={(e) => setDepartment(e.target.value)}
                                    placeholder="General Medicine"
                                />
                            </div>

                            <div className="space-y-1.5">
                                <Label htmlFor="adm-bed">Available Bed *</Label>
                                <select
                                    id="adm-bed"
                                    required
                                    value={bedId}
                                    onChange={(e) => setBedId(e.target.value)}
                                    className="flex h-10 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                                >
                                    {availableBeds.length === 0 && <option value="">No available beds</option>}
                                    {availableBeds.map((b) => (
                                        <option key={b.id} value={b.id}>
                                            {b.ward.name} — Bed {b.bedNumber} ({b.bedType})
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div className="space-y-1.5">
                                <Label htmlFor="adm-datetime">Admission Date & Time (Optional)</Label>
                                <Input
                                    id="adm-datetime"
                                    type="datetime-local"
                                    value={admittedAt}
                                    onChange={(e) => setAdmittedAt(e.target.value)}
                                />
                            </div>

                            <div className="space-y-1.5">
                                <Label htmlFor="adm-reason">Reason for Admission *</Label>
                                <Input
                                    id="adm-reason"
                                    required
                                    value={reason}
                                    onChange={(e) => setReason(e.target.value)}
                                    placeholder="Acute pneumonia requiring IV antibiotics"
                                />
                            </div>

                            <div className="sm:col-span-2 lg:col-span-3">
                                <Button
                                    type="submit"
                                    disabled={
                                        submitting ||
                                        eligiblePatients.length === 0 ||
                                        doctors.length === 0 ||
                                        availableBeds.length === 0
                                    }
                                >
                                    {submitting ? "Admitting..." : "Admit Patient & Allocate Bed"}
                                </Button>
                            </div>
                        </form>
                    </CardContent>
                </Card>
            )}

            <Card>
                <CardHeader className="space-y-4">
                    <div>
                        <CardTitle>Inpatient Admissions ({visibleAdmissions.length})</CardTitle>
                        <CardDescription>
                            Filter between active inpatients and discharged stays, or search by patient, ward, or
                            bed.
                        </CardDescription>
                    </div>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                        <Input
                            aria-label="Search admissions"
                            className="sm:col-span-2"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="Search patient name, UHID, doctor, ward, or bed..."
                        />
                        <select
                            aria-label="Filter admissions by status"
                            value={statusFilter}
                            onChange={(e) => setStatusFilter(e.target.value as "ALL" | AdmissionStatus)}
                            className="flex h-10 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                        >
                            <option value="ADMITTED">Current Inpatients (Admitted)</option>
                            <option value="DISCHARGED">Discharged</option>
                            <option value="ALL">All Admissions</option>
                        </select>
                    </div>
                </CardHeader>

                <CardContent>
                    <div className="overflow-x-auto">
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Admitted At</TableHead>
                                    <TableHead>Patient</TableHead>
                                    <TableHead>Ward / Bed</TableHead>
                                    <TableHead>Attending Doctor</TableHead>
                                    <TableHead>Reason</TableHead>
                                    <TableHead>Status</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {visibleAdmissions.length === 0 ? (
                                    <TableRow>
                                        <TableCell colSpan={6}>
                                            {admissions.length > 0 && hasActiveFilters ? (
                                                <EmptyState
                                                    message="No admission records match your current search or status filter."
                                                    description="Clear your search or switch the filter to All Admissions to view discharged stays."
                                                    actionLabel="Reset filters"
                                                    onAction={clearFilters}
                                                />
                                            ) : eligiblePatients.length === 0 ? (
                                                <EmptyState
                                                    message="No IPD admissions recorded yet."
                                                    description="Register a patient first before creating an inpatient admission."
                                                    actionLabel="Go to Patients"
                                                    actionHref="/patients"
                                                />
                                            ) : availableBeds.length === 0 ? (
                                                <EmptyState
                                                    message="No IPD admissions recorded yet."
                                                    description="Create a ward and add an available bed before admitting an inpatient."
                                                    actionLabel="Manage Wards & Beds"
                                                    actionHref="/beds"
                                                />
                                            ) : (
                                                <EmptyState
                                                    message="No IPD admissions recorded yet."
                                                    description={
                                                        canAdmit
                                                            ? "Use the New IPD Admission form above to admit a patient and allocate a bed."
                                                            : "Inpatient admissions will appear here once recorded by clinical or reception staff."
                                                    }
                                                    actionLabel={canAdmit ? "Admit first patient" : undefined}
                                                    onAction={
                                                        canAdmit
                                                            ? () => focusElementById("adm-patient")
                                                            : undefined
                                                    }
                                                />
                                            )}
                                        </TableCell>
                                    </TableRow>
                                ) : (
                                    visibleAdmissions.map((adm) => (
                                        <TableRow key={adm.id}>
                                            <TableCell className="whitespace-nowrap">
                                                {new Date(adm.admittedAt).toLocaleString()}
                                            </TableCell>
                                            <TableCell className="font-medium">
                                                {adm.patient.fullName}{" "}
                                                <span className="text-xs text-slate-500">({adm.patient.uhid})</span>
                                            </TableCell>
                                            <TableCell>
                                                {adm.ward.name} — <span className="font-medium">{adm.bed.bedNumber}</span>
                                            </TableCell>
                                            <TableCell>
                                                {adm.doctor.name}{" "}
                                                <span className="text-xs text-slate-500">({adm.department})</span>
                                            </TableCell>
                                            <TableCell>{adm.reason}</TableCell>
                                            <TableCell>
                                                <Badge
                                                    variant="outline"
                                                    className={
                                                        adm.status === "ADMITTED"
                                                            ? "border-sky-200 bg-sky-50 text-sky-700"
                                                            : "border-slate-200 bg-slate-100 text-slate-600"
                                                    }
                                                >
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
        </div>
    );
}
