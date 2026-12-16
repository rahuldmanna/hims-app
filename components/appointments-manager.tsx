"use client";

import { useMemo, useState, type FormEvent } from "react";
import type {
    Appointment,
    AppointmentStatus,
    Consultation,
    Doctor,
    Patient,
    UserRole,
} from "@prisma/client";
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
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { ALLOWED_STATUS_TRANSITIONS, createAppointmentSchema } from "@/lib/validators/appointment";
import { EmptyState, focusElementById } from "@/components/empty-state";
import { saveConsultationSchema } from "@/lib/validators/consultation";

export type AppointmentWithRelations = Appointment & {
    patient: Pick<Patient, "id" | "uhid" | "fullName" | "phone">;
    doctor: Pick<Doctor, "id" | "name" | "department" | "speciality">;
    consultation?: Consultation | null;
};

interface AppointmentsManagerProps {
    initialAppointments: AppointmentWithRelations[];
    patients: Pick<Patient, "id" | "uhid" | "fullName">[];
    doctors: Pick<Doctor, "id" | "name" | "department" | "speciality" | "availability">[];
    role: UserRole;
}

const STATUS_LABELS: Record<AppointmentStatus, string> = {
    BOOKED: "Booked",
    CONFIRMED: "Confirmed",
    CHECKED_IN: "Checked-in",
    COMPLETED: "Completed",
    CANCELLED: "Cancelled",
};

const ACTION_LABELS: Record<AppointmentStatus, string> = {
    BOOKED: "Book",
    CONFIRMED: "Confirm",
    CHECKED_IN: "Check In",
    COMPLETED: "Complete",
    CANCELLED: "Cancel",
};

function getStatusBadgeClass(status: AppointmentStatus): string {
    switch (status) {
        case "BOOKED":
            return "border-sky-200 bg-sky-50 text-sky-700";
        case "CONFIRMED":
            return "border-indigo-200 bg-indigo-50 text-indigo-700";
        case "CHECKED_IN":
            return "border-amber-200 bg-amber-50 text-amber-800";
        case "COMPLETED":
            return "border-emerald-200 bg-emerald-50 text-emerald-700";
        case "CANCELLED":
            return "border-slate-200 bg-slate-100 text-slate-600";
    }
}

export function AppointmentsManager({
    initialAppointments,
    patients,
    doctors,
    role,
}: AppointmentsManagerProps) {
    const [appointments, setAppointments] =
        useState<AppointmentWithRelations[]>(initialAppointments);
    const [patientId, setPatientId] = useState(patients[0]?.id ?? "");
    const [doctorId, setDoctorId] = useState(doctors[0]?.id ?? "");
    const [department, setDepartment] = useState(doctors[0]?.department ?? "");
    const [dateTime, setDateTime] = useState("");
    const [reason, setReason] = useState("");
    const [submitting, setSubmitting] = useState(false);

    const [statusFilter, setStatusFilter] = useState<"ALL" | AppointmentStatus>("ALL");
    const [searchQuery, setSearchQuery] = useState("");
    const [updatingAction, setUpdatingAction] = useState<{
        id: string;
        target: AppointmentStatus;
    } | null>(null);
    const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(
        null
    );

    // Consultation modal state
    const [consultTarget, setConsultTarget] = useState<AppointmentWithRelations | null>(null);
    const [consultForm, setConsultForm] = useState({
        symptoms: "",
        diagnosis: "",
        notes: "",
        advice: "",
        prescription: "",
    });
    const [savingConsult, setSavingConsult] = useState(false);
    const [consultError, setConsultError] = useState<string | null>(null);

    const canBook = role === "ADMIN" || role === "RECEPTION";
    const canUpdateStatus = role === "ADMIN" || role === "RECEPTION" || role === "DOCTOR";
    const canWriteConsultation = role === "ADMIN" || role === "DOCTOR";

    function handleDoctorChange(nextDoctorId: string) {
        setDoctorId(nextDoctorId);
        const selected = doctors.find((d) => d.id === nextDoctorId);
        if (selected) {
            setDepartment(selected.department);
        }
    }

    const hasActiveFilters = searchQuery.trim().length > 0 || statusFilter !== "ALL";

    function clearFilters() {
        setSearchQuery("");
        setStatusFilter("ALL");
    }

    const visibleAppointments = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return appointments.filter((appt) => {
            const matchesStatus = statusFilter === "ALL" || appt.status === statusFilter;
            const matchesQuery =
                !q ||
                appt.patient.fullName.toLowerCase().includes(q) ||
                appt.patient.uhid.toLowerCase().includes(q) ||
                appt.doctor.name.toLowerCase().includes(q) ||
                appt.department.toLowerCase().includes(q);
            return matchesStatus && matchesQuery;
        });
    }, [appointments, statusFilter, searchQuery]);

    async function handleSubmit(e: FormEvent<HTMLFormElement>) {
        e.preventDefault();
        setFeedback(null);

        const parsed = createAppointmentSchema.safeParse({
            patientId,
            doctorId,
            department,
            dateTime,
            reason,
        });

        if (!parsed.success) {
            setFeedback({
                type: "error",
                text: parsed.error.issues[0]?.message ?? "Please fill in all required appointment fields",
            });
            return;
        }

        if (Number.isNaN(new Date(parsed.data.dateTime).getTime())) {
            setFeedback({ type: "error", text: "Invalid appointment date and time" });
            return;
        }

        setSubmitting(true);

        try {
            const res = await fetch("/api/appointments", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(parsed.data),
            });

            const data = await res.json();
            if (!res.ok) {
                setFeedback({ type: "error", text: data.error ?? "Failed to book appointment" });
                setSubmitting(false);
                return;
            }

            setAppointments((prev) => [...prev, { ...data.appointment, consultation: null }]);
            setDateTime("");
            setReason("");
            setFeedback({
                type: "success",
                text: `Booked appointment for ${data.appointment.patient.fullName} with ${data.appointment.doctor.name}`,
            });
        } catch {
            setFeedback({ type: "error", text: "Network error while booking appointment" });
        } finally {
            setSubmitting(false);
        }
    }

    async function handleStatusTransition(appointmentId: string, nextStatus: AppointmentStatus) {
        if (updatingAction?.id === appointmentId) return;
        setFeedback(null);
        setUpdatingAction({ id: appointmentId, target: nextStatus });

        try {
            const res = await fetch(`/api/appointments/${appointmentId}/status`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ status: nextStatus }),
            });

            const data = await res.json();
            if (!res.ok) {
                setFeedback({ type: "error", text: data.error ?? "Failed to update appointment status" });
                return;
            }

            setAppointments((prev) =>
                prev.map((item) =>
                    item.id === appointmentId
                        ? { ...data.appointment, consultation: item.consultation ?? null }
                        : item
                )
            );
            setFeedback({
                type: "success",
                text: `Updated ${data.appointment.patient.fullName}'s appointment to ${STATUS_LABELS[nextStatus]}`,
            });
        } catch {
            setFeedback({ type: "error", text: "Network error while updating status" });
        } finally {
            setUpdatingAction(null);
        }
    }

    function openConsultationModal(appt: AppointmentWithRelations) {
        setConsultError(null);
        setConsultTarget(appt);
        setConsultForm({
            symptoms: appt.consultation?.symptoms ?? appt.reason,
            diagnosis: appt.consultation?.diagnosis ?? "",
            notes: appt.consultation?.notes ?? "",
            advice: appt.consultation?.advice ?? "",
            prescription: appt.consultation?.prescription ?? "",
        });
    }

    async function handleSaveConsultation(e: FormEvent<HTMLFormElement>) {
        e.preventDefault();
        if (!consultTarget) return;
        setConsultError(null);
        setFeedback(null);

        const parsed = saveConsultationSchema.safeParse({
            appointmentId: consultTarget.id,
            ...consultForm,
        });

        if (!parsed.success) {
            setConsultError(
                parsed.error.issues[0]?.message ?? "Please fill in all required consultation fields"
            );
            return;
        }

        setSavingConsult(true);

        try {
            const res = await fetch("/api/consultations", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(parsed.data),
            });

            const data = await res.json();
            if (!res.ok) {
                setConsultError(data.error ?? "Failed to save consultation");
                setSavingConsult(false);
                return;
            }

            setAppointments((prev) =>
                prev.map((item) => (item.id === consultTarget.id ? data.appointment : item))
            );
            setConsultTarget(null);
            setFeedback({
                type: "success",
                text: `Saved consultation and marked ${data.appointment.patient.fullName}'s visit Completed`,
            });
        } catch {
            setConsultError("Network error while saving consultation");
        } finally {
            setSavingConsult(false);
        }
    }

    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
                    Appointments & OPD Consultation
                </h1>
                <p className="text-sm text-slate-600">
                    Schedule visits, manage check-in flow, and record clinical consultation notes and
                    prescriptions.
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

            {canBook && (
                <Card>
                    <CardHeader>
                        <CardTitle>Book New Appointment</CardTitle>
                        <CardDescription>
                            Select a registered patient, active doctor, department, and date/time slot.
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        <form noValidate onSubmit={handleSubmit} className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                            <div className="space-y-1.5">
                                <Label htmlFor="appt-patient">Patient *</Label>
                                <select
                                    id="appt-patient"
                                    required
                                    value={patientId}
                                    onChange={(e) => setPatientId(e.target.value)}
                                    className="flex h-10 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                                >
                                    {patients.length === 0 && <option value="">No patients available</option>}
                                    {patients.map((p) => (
                                        <option key={p.id} value={p.id}>
                                            {p.uhid} — {p.fullName}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div className="space-y-1.5">
                                <Label htmlFor="appt-doctor">Doctor *</Label>
                                <select
                                    id="appt-doctor"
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
                                <Label htmlFor="appt-department">Department *</Label>
                                <Input
                                    id="appt-department"
                                    required
                                    value={department}
                                    onChange={(e) => setDepartment(e.target.value)}
                                    placeholder="General Medicine"
                                />
                            </div>

                            <div className="space-y-1.5">
                                <Label htmlFor="appt-datetime">Date & Time Slot *</Label>
                                <Input
                                    id="appt-datetime"
                                    type="datetime-local"
                                    required
                                    value={dateTime}
                                    onChange={(e) => setDateTime(e.target.value)}
                                />
                            </div>

                            <div className="space-y-1.5 sm:col-span-2">
                                <Label htmlFor="appt-reason">Reason for Visit *</Label>
                                <Input
                                    id="appt-reason"
                                    required
                                    value={reason}
                                    onChange={(e) => setReason(e.target.value)}
                                    placeholder="Fever and cough for 3 days"
                                />
                            </div>

                            <div className="sm:col-span-2 lg:col-span-3">
                                <Button
                                    type="submit"
                                    disabled={submitting || patients.length === 0 || doctors.length === 0}
                                >
                                    {submitting ? "Booking..." : "Book Appointment"}
                                </Button>
                            </div>
                        </form>
                    </CardContent>
                </Card>
            )}

            <Card>
                <CardHeader className="space-y-4">
                    <div>
                        <CardTitle>Appointment Queue ({visibleAppointments.length})</CardTitle>
                        <CardDescription>
                            Open any active appointment to record diagnosis, clinical notes, and prescriptions.
                        </CardDescription>
                    </div>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                        <Input
                            aria-label="Search appointments"
                            className="sm:col-span-2"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="Search patient name, UHID, doctor, or department..."
                        />
                        <select
                            aria-label="Filter appointments by status"
                            value={statusFilter}
                            onChange={(e) => setStatusFilter(e.target.value as "ALL" | AppointmentStatus)}
                            className="flex h-10 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                        >
                            <option value="ALL">All Statuses</option>
                            <option value="BOOKED">Booked</option>
                            <option value="CONFIRMED">Confirmed</option>
                            <option value="CHECKED_IN">Checked-in</option>
                            <option value="COMPLETED">Completed</option>
                            <option value="CANCELLED">Cancelled</option>
                        </select>
                    </div>
                </CardHeader>

                <CardContent>
                    <div className="overflow-x-auto">
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Date & Time</TableHead>
                                    <TableHead>Patient</TableHead>
                                    <TableHead>Doctor</TableHead>
                                    <TableHead>Department</TableHead>
                                    <TableHead>Reason / Diagnosis</TableHead>
                                    <TableHead>Status</TableHead>
                                    <TableHead className="text-right">Actions</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {visibleAppointments.length === 0 ? (
                                    <TableRow>
                                        <TableCell colSpan={7}>
                                            {hasActiveFilters ? (
                                                <EmptyState
                                                    message="No appointments match your current search or status filter."
                                                    description="Try a different search query or reset status filtering to view all visits."
                                                    actionLabel="Reset filters"
                                                    onAction={clearFilters}
                                                />
                                            ) : patients.length === 0 ? (
                                                <EmptyState
                                                    message="No appointments booked yet."
                                                    description="Register a patient first before booking an OPD appointment."
                                                    actionLabel="Go to Patients"
                                                    actionHref="/patients"
                                                />
                                            ) : doctors.length === 0 ? (
                                                <EmptyState
                                                    message="No appointments booked yet."
                                                    description="Add an active doctor profile before scheduling OPD appointments."
                                                    actionLabel="Go to Doctors"
                                                    actionHref="/doctors"
                                                />
                                            ) : (
                                                <EmptyState
                                                    message="No appointments booked yet."
                                                    description={
                                                        canBook
                                                            ? "Use the Book New Appointment form above to schedule a patient visit."
                                                            : "Booked OPD appointments will appear here once scheduled by reception."
                                                    }
                                                    actionLabel={canBook ? "Book first appointment" : undefined}
                                                    onAction={
                                                        canBook
                                                            ? () => focusElementById("appt-patient")
                                                            : undefined
                                                    }
                                                />
                                            )}
                                        </TableCell>
                                    </TableRow>
                                ) : (
                                    visibleAppointments.map((appt) => {
                                        const nextStates = ALLOWED_STATUS_TRANSITIONS[appt.status];
                                        return (
                                            <TableRow key={appt.id}>
                                                <TableCell className="whitespace-nowrap">
                                                    {new Date(appt.dateTime).toLocaleString()}
                                                </TableCell>
                                                <TableCell className="font-medium">
                                                    {appt.patient.fullName}{" "}
                                                    <span className="text-xs text-slate-500">({appt.patient.uhid})</span>
                                                </TableCell>
                                                <TableCell>{appt.doctor.name}</TableCell>
                                                <TableCell>{appt.department}</TableCell>
                                                <TableCell>
                                                    <div>{appt.reason}</div>
                                                    {appt.consultation && (
                                                        <div className="mt-0.5 text-xs font-medium text-emerald-700">
                                                            Dx: {appt.consultation.diagnosis}
                                                        </div>
                                                    )}
                                                </TableCell>
                                                <TableCell>
                                                    <Badge variant="outline" className={getStatusBadgeClass(appt.status)}>
                                                        {STATUS_LABELS[appt.status]}
                                                    </Badge>
                                                </TableCell>
                                                <TableCell className="space-x-1.5 text-right whitespace-nowrap">
                                                    {appt.status !== "CANCELLED" &&
                                                        (canWriteConsultation || appt.consultation) && (
                                                            <Button
                                                                variant="secondary"
                                                                size="sm"
                                                                onClick={() => openConsultationModal(appt)}
                                                            >
                                                                {appt.consultation ? "View / Edit Notes" : "Consult"}
                                                            </Button>
                                                        )}
                                                    {canUpdateStatus &&
                                                        nextStates.map((target) => {
                                                            const isUpdatingRow = updatingAction?.id === appt.id;
                                                    const isUpdatingTarget =
                                                    isUpdatingRow && updatingAction.target === target;
                                                    return (
                                                    <Button
                                                        key={target}
                                                        variant={target === "CANCELLED" ? "ghost" : "outline"}
                                                        size="sm"
                                                        disabled={isUpdatingRow}
                                                        onClick={() => handleStatusTransition(appt.id, target)}
                                                    >
                                                        {isUpdatingTarget ? "Updating..." : ACTION_LABELS[target]}
                                                    </Button>
                                                    );
                                                        })}
                                                </TableCell>
                                            </TableRow>
                                        );
                                    })
                                )}
                            </TableBody>
                        </Table>
                    </div>
                </CardContent>
            </Card>

            {/* Consultation Modal */}
            <Dialog
                open={Boolean(consultTarget)}
                onOpenChange={(open) => {
                    if (!open) {
                        setConsultTarget(null);
                        setConsultError(null);
                    }
                }}
            >
                <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
                    <DialogHeader>
                        <DialogTitle>
                            Consultation — {consultTarget?.patient.fullName} ({consultTarget?.patient.uhid})
                        </DialogTitle>
                        <DialogDescription>
                            Attending: {consultTarget?.doctor.name} ({consultTarget?.department}). Saving marks
                            the appointment as Completed.
                        </DialogDescription>
                    </DialogHeader>

                    <form noValidate onSubmit={handleSaveConsultation} className="space-y-3">
                        {consultError && (
                            <div
                                role="alert"
                                className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800"
                            >
                                {consultError}
                            </div>
                        )}
                        <div className="space-y-1">
                            <Label htmlFor="consult-symptoms">Presenting Symptoms *</Label>
                            <Input
                                id="consult-symptoms"
                                required
                                disabled={!canWriteConsultation}
                                value={consultForm.symptoms}
                                onChange={(e) => setConsultForm({ ...consultForm, symptoms: e.target.value })}
                                placeholder="Fever (101°F), dry cough, fatigue"
                            />
                        </div>

                        <div className="space-y-1">
                            <Label htmlFor="consult-diagnosis">Diagnosis *</Label>
                            <Input
                                id="consult-diagnosis"
                                required
                                disabled={!canWriteConsultation}
                                value={consultForm.diagnosis}
                                onChange={(e) => setConsultForm({ ...consultForm, diagnosis: e.target.value })}
                                placeholder="Acute viral upper respiratory infection"
                            />
                        </div>

                        <div className="space-y-1">
                            <Label htmlFor="consult-notes">Clinical Visit Notes</Label>
                            <textarea
                                id="consult-notes"
                                rows={3}
                                disabled={!canWriteConsultation}
                                value={consultForm.notes}
                                onChange={(e) => setConsultForm({ ...consultForm, notes: e.target.value })}
                                placeholder="Vitals stable, chest clear on auscultation, hydration advised."
                                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                            />
                        </div>

                        <div className="space-y-1">
                            <Label htmlFor="consult-prescription">Prescription Items *</Label>
                            <textarea
                                id="consult-prescription"
                                rows={3}
                                required
                                disabled={!canWriteConsultation}
                                value={consultForm.prescription}
                                onChange={(e) =>
                                    setConsultForm({ ...consultForm, prescription: e.target.value })
                                }
                                placeholder={"1. Paracetamol 650mg — 1 tab SOS for fever\n2. Cetirizine 10mg — 1 tab at bedtime x 5 days"}
                                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                            />
                        </div>

                        <div className="space-y-1">
                            <Label htmlFor="consult-advice">Patient Advice & Follow-up</Label>
                            <Input
                                id="consult-advice"
                                disabled={!canWriteConsultation}
                                value={consultForm.advice}
                                onChange={(e) => setConsultForm({ ...consultForm, advice: e.target.value })}
                                placeholder="Warm fluids, rest, follow up in 3 days if fever persists"
                            />
                        </div>

                        <DialogFooter>
                            <Button type="button" variant="outline" onClick={() => setConsultTarget(null)}>
                                Close
                            </Button>
                            {canWriteConsultation && (
                                <Button type="submit" disabled={savingConsult}>
                                    {savingConsult ? "Saving..." : "Save Consultation & Complete"}
                                </Button>
                            )}
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </div>
    );
}
