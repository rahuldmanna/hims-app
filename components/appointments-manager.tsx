"use client";

import { useState, type FormEvent } from "react";
import type { Appointment, AppointmentStatus, Doctor, Patient, UserRole } from "@prisma/client";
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

export type AppointmentWithRelations = Appointment & {
    patient: Pick<Patient, "id" | "uhid" | "fullName" | "phone">;
    doctor: Pick<Doctor, "id" | "name" | "department" | "speciality">;
};

interface AppointmentsManagerProps {
    initialAppointments: AppointmentWithRelations[];
    patients: Pick<Patient, "id" | "uhid" | "fullName">[];
    doctors: Pick<Doctor, "id" | "name" | "department" | "speciality" | "availability">[];
    role: UserRole;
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
    const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(
        null
    );

    const canBook = role === "ADMIN" || role === "RECEPTION";

    function handleDoctorChange(nextDoctorId: string) {
        setDoctorId(nextDoctorId);
        const selected = doctors.find((d) => d.id === nextDoctorId);
        if (selected) {
            setDepartment(selected.department);
        }
    }

    async function handleSubmit(e: FormEvent<HTMLFormElement>) {
        e.preventDefault();
        setFeedback(null);
        setSubmitting(true);

        try {
            const res = await fetch("/api/appointments", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    patientId,
                    doctorId,
                    department,
                    dateTime,
                    reason,
                }),
            });

            const data = await res.json();
            if (!res.ok) {
                setFeedback({ type: "error", text: data.error ?? "Failed to book appointment" });
                setSubmitting(false);
                return;
            }

            setAppointments((prev) => [...prev, data.appointment]);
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

    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
                    Appointments & OPD Booking
                </h1>
                <p className="text-sm text-slate-600">
                    Schedule outpatient appointments while preventing duplicate active slots for the same doctor.
                </p>
            </div>

            {feedback && (
                <div
                    role="status"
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
                        <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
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
                <CardHeader>
                    <CardTitle>Scheduled Appointments ({appointments.length})</CardTitle>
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
                                    <TableHead>Reason</TableHead>
                                    <TableHead>Status</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {appointments.length === 0 ? (
                                    <TableRow>
                                        <TableCell colSpan={6} className="py-8 text-center text-slate-500">
                                            No appointments scheduled yet.
                                        </TableCell>
                                    </TableRow>
                                ) : (
                                    appointments.map((appt) => (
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
                                            <TableCell>{appt.reason}</TableCell>
                                            <TableCell>
                                                <Badge variant="outline">{appt.status as AppointmentStatus}</Badge>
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
