"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import type { Gender, Patient, UserRole } from "@prisma/client";
import { Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import Link from "next/link";
import { EmptyState, focusElementById } from "@/components/empty-state";
import { createPatientSchema, updatePatientSchema } from "@/lib/validators/patient";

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

interface PatientsManagerProps {
    initialPatients: Patient[];
    role: UserRole;
    showRegistrationForm?: boolean;
}

const EMPTY_FORM = {
    fullName: "",
    age: "",
    dateOfBirth: "",
    gender: "MALE" as Gender,
    phone: "",
    email: "",
    address: "",
    emergencyContactName: "",
    emergencyContactPhone: "",
};

export function PatientsManager({
    initialPatients,
    role,
    showRegistrationForm = true,
}: PatientsManagerProps) {
    const [patients, setPatients] = useState<Patient[]>(initialPatients);
    const [searchQuery, setSearchQuery] = useState("");
    const [genderFilter, setGenderFilter] = useState<"ALL" | Gender>("ALL");
    const [searching, setSearching] = useState(false);

    const [form, setForm] = useState(EMPTY_FORM);
    const [submitting, setSubmitting] = useState(false);
    const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(
        null
    );

    const [editingPatient, setEditingPatient] = useState<Patient | null>(null);
    const [editForm, setEditForm] = useState({
        fullName: "",
        age: "",
        gender: "MALE" as Gender,
        phone: "",
        address: "",
        emergencyContactName: "",
        emergencyContactPhone: "",
    });
    const [savingEdit, setSavingEdit] = useState(false);
    const [editError, setEditError] = useState<string | null>(null);
    const [deletingId, setDeletingId] = useState<string | null>(null);

    const canWrite = role === "ADMIN" || role === "RECEPTION";
    const canDelete = role === "ADMIN";

    // Sync with backend search API when searchQuery changes (debounced)
    useEffect(() => {
        const trimmed = searchQuery.trim();
        const timer = setTimeout(async () => {
            setSearching(true);
            try {
                const url = trimmed
                    ? `/api/patients?q=${encodeURIComponent(trimmed)}`
                    : "/api/patients";
                const res = await fetch(url);
                if (res.ok) {
                    const data = await res.json();
                    setPatients(data.patients ?? []);
                }
            } catch {
                // Keep current list on transient network error
            } finally {
                setSearching(false);
            }
        }, 200);

        return () => clearTimeout(timer);
    }, [searchQuery]);

    const visiblePatients = useMemo(() => {
        if (genderFilter === "ALL") return patients;
        return patients.filter((p) => p.gender === genderFilter);
    }, [patients, genderFilter]);

    const hasActiveFilters = searchQuery.trim().length > 0 || genderFilter !== "ALL";

    function clearFilters() {
        setSearchQuery("");
        setGenderFilter("ALL");
    }

    async function handleCreate(e: FormEvent<HTMLFormElement>) {
        e.preventDefault();
        setFeedback(null);

        const ageText = form.age.trim();
        if (ageText && Number.isNaN(Number(ageText))) {
            setFeedback({ type: "error", text: "Enter a valid age in years" });
            return;
        }

        const parsed = createPatientSchema.safeParse({
            fullName: form.fullName,
            age: ageText ? Number(ageText) : undefined,
            dateOfBirth: form.dateOfBirth,
            gender: form.gender,
            phone: form.phone,
            email: form.email,
            address: form.address,
            emergencyContactName: form.emergencyContactName,
            emergencyContactPhone: form.emergencyContactPhone,
        });

        if (!parsed.success) {
            setFeedback({
                type: "error",
                text: parsed.error.issues[0]?.message ?? "Please check the required patient fields",
            });
            return;
        }

        setSubmitting(true);

        try {
            const res = await fetch("/api/patients", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(parsed.data),
            });

            const data = await res.json();
            if (!res.ok) {
                setFeedback({ type: "error", text: data.error ?? "Failed to register patient" });
                setSubmitting(false);
                return;
            }

            setPatients((prev) => [data.patient, ...prev]);
            setForm(EMPTY_FORM);
            setFeedback({
                type: "success",
                text: `Registered ${data.patient.fullName} with UHID ${data.patient.uhid}`,
            });
        } catch {
            setFeedback({ type: "error", text: "Network error while registering patient" });
        } finally {
            setSubmitting(false);
        }
    }

    function openEdit(patient: Patient) {
        setEditError(null);
        setEditingPatient(patient);
        setEditForm({
            fullName: patient.fullName,
            age: patient.age !== null ? String(patient.age) : "",
            gender: patient.gender,
            phone: patient.phone,
            address: patient.address,
            emergencyContactName: patient.emergencyContactName,
            emergencyContactPhone: patient.emergencyContactPhone,
        });
    }

    async function handleUpdate(e: FormEvent<HTMLFormElement>) {
        e.preventDefault();
        if (!editingPatient) return;
        setEditError(null);
        setFeedback(null);

        const fullName = editForm.fullName.trim();
        const phone = editForm.phone.trim();
        const address = editForm.address.trim();
        const emergencyContactName = editForm.emergencyContactName.trim();
        const emergencyContactPhone = editForm.emergencyContactPhone.trim();
        const ageText = editForm.age.trim();

        if (fullName.length < 2) {
            setEditError("Full name is required (at least 2 characters)");
            return;
        }
        if (ageText && Number.isNaN(Number(ageText))) {
            setEditError("Enter a valid age in years");
            return;
        }
        if (phone.length < 7) {
            setEditError("Phone number is required (at least 7 characters)");
            return;
        }
        if (address.length < 4) {
            setEditError("Address is required (at least 4 characters)");
            return;
        }
        if (emergencyContactName.length < 2) {
            setEditError("Emergency contact name is required");
            return;
        }
        if (emergencyContactPhone.length < 7) {
            setEditError("Emergency contact phone is required");
            return;
        }

        const parsed = updatePatientSchema.safeParse({
            fullName,
            age: ageText ? Number(ageText) : null,
            gender: editForm.gender,
            phone,
            address,
            emergencyContactName,
            emergencyContactPhone,
        });

        if (!parsed.success) {
            setEditError(parsed.error.issues[0]?.message ?? "Please check the patient details");
            return;
        }

        setSavingEdit(true);

        try {
            const res = await fetch(`/api/patients/${editingPatient.id}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(parsed.data),
            });

            const data = await res.json();
            if (!res.ok) {
                setEditError(data.error ?? "Failed to update patient");
                setSavingEdit(false);
                return;
            }

            setPatients((prev) =>
                prev.map((item) => (item.id === editingPatient.id ? data.patient : item))
            );
            setEditingPatient(null);
            setFeedback({ type: "success", text: `Updated record for ${data.patient.uhid}` });
        } catch {
            setEditError("Network error while updating patient");
        } finally {
            setSavingEdit(false);
        }
    }

    async function handleDelete(patient: Patient) {
        if (deletingId === patient.id) return;
        setFeedback(null);
        setDeletingId(patient.id);
        try {
            const res = await fetch(`/api/patients/${patient.id}`, { method: "DELETE" });
            const data = await res.json();
            if (!res.ok) {
                setFeedback({ type: "error", text: data.error ?? "Could not delete patient" });
                return;
            }
            setPatients((prev) => prev.filter((item) => item.id !== patient.id));
            setFeedback({ type: "success", text: `Removed patient ${patient.uhid}` });
        } catch {
            setFeedback({ type: "error", text: "Network error while deleting patient" });
        } finally {
            setDeletingId(null);
        }
    }

    return (
        <div className="space-y-6">
            <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                <div>
                    <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
                        Patient Directory & Records
                    </h1>
                    <p className="text-sm text-slate-600">
                        Search by UHID, patient name, or phone number, and review patient demographics.
                    </p>
                </div>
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

            {canWrite && showRegistrationForm && (
                <Card>
                    <CardHeader>
                        <CardTitle>New Patient Registration</CardTitle>
                        <CardDescription>
                            A unique UHID is generated automatically upon registration.
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        <form noValidate onSubmit={handleCreate} className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                            <div className="space-y-1.5">
                                <Label htmlFor="fullName">Full Name *</Label>
                                <Input
                                    id="fullName"
                                    required
                                    value={form.fullName}
                                    onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                                    placeholder="Ananya Sharma"
                                />
                            </div>

                            <div className="space-y-1.5">
                                <Label htmlFor="age">Age (years)</Label>
                                <Input
                                    id="age"
                                    type="number"
                                    min={0}
                                    max={130}
                                    value={form.age}
                                    onChange={(e) => setForm({ ...form, age: e.target.value })}
                                    placeholder="28"
                                />
                            </div>

                            <div className="space-y-1.5">
                                <Label htmlFor="dateOfBirth">Date of Birth</Label>
                                <Input
                                    id="dateOfBirth"
                                    type="date"
                                    value={form.dateOfBirth}
                                    onChange={(e) => setForm({ ...form, dateOfBirth: e.target.value })}
                                />
                            </div>

                            <div className="space-y-1.5">
                                <Label htmlFor="gender">Gender *</Label>
                                <select
                                    id="gender"
                                    value={form.gender}
                                    onChange={(e) => setForm({ ...form, gender: e.target.value as Gender })}
                                    className="flex h-10 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                                >
                                    <option value="MALE">Male</option>
                                    <option value="FEMALE">Female</option>
                                    <option value="OTHER">Other</option>
                                </select>
                            </div>

                            <div className="space-y-1.5">
                                <Label htmlFor="phone">Phone *</Label>
                                <Input
                                    id="phone"
                                    required
                                    value={form.phone}
                                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                                    placeholder="9876543210"
                                />
                            </div>

                            <div className="space-y-1.5">
                                <Label htmlFor="email">Email (Optional)</Label>
                                <Input
                                    id="email"
                                    type="email"
                                    value={form.email}
                                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                                    placeholder="patient@example.com"
                                />
                            </div>

                            <div className="space-y-1.5 sm:col-span-2 lg:col-span-3">
                                <Label htmlFor="address">Address *</Label>
                                <Input
                                    id="address"
                                    required
                                    value={form.address}
                                    onChange={(e) => setForm({ ...form, address: e.target.value })}
                                    placeholder="42 MG Road, Varanasi, UP"
                                />
                            </div>

                            <div className="space-y-1.5">
                                <Label htmlFor="emergencyContactName">Emergency Contact Name *</Label>
                                <Input
                                    id="emergencyContactName"
                                    required
                                    value={form.emergencyContactName}
                                    onChange={(e) => setForm({ ...form, emergencyContactName: e.target.value })}
                                    placeholder="Rajesh Sharma"
                                />
                            </div>

                            <div className="space-y-1.5">
                                <Label htmlFor="emergencyContactPhone">Emergency Contact Phone *</Label>
                                <Input
                                    id="emergencyContactPhone"
                                    required
                                    value={form.emergencyContactPhone}
                                    onChange={(e) => setForm({ ...form, emergencyContactPhone: e.target.value })}
                                    placeholder="9876501234"
                                />
                            </div>

                            <div className="flex items-end">
                                <Button type="submit" className="w-full" disabled={submitting}>
                                    {submitting ? "Registering..." : "Register Patient"}
                                </Button>
                            </div>
                        </form>
                    </CardContent>
                </Card>
            )}

            <Card>
                <CardHeader className="space-y-4">
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                        <div>
                            <CardTitle>Patients ({visiblePatients.length})</CardTitle>
                            <CardDescription>
                                {searching
                                    ? "Searching directory..."
                                    : "Showing matching patient records from the database."}
                            </CardDescription>
                        </div>
                        {hasActiveFilters && (
                            <Button variant="ghost" size="sm" onClick={clearFilters} className="gap-1.5">
                                <X className="h-4 w-4" />
                                Reset filters
                            </Button>
                        )}
                    </div>

                    {/* Search & Gender Filter Bar */}
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                        <div className="relative sm:col-span-2">
                            <Search className="pointer-events-none absolute top-3 left-3 h-4 w-4 text-slate-400" />
                            <Input
                                aria-label="Search patients by UHID, name, or phone"
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                                placeholder="Search by UHID (e.g. UHID-2026), name, or phone..."
                                className="pl-9"
                            />
                        </div>

                        <div>
                            <select
                                aria-label="Filter patients by gender"
                                value={genderFilter}
                                onChange={(e) => setGenderFilter(e.target.value as "ALL" | Gender)}
                                className="flex h-10 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                            >
                                <option value="ALL">All Genders</option>
                                <option value="MALE">Male</option>
                                <option value="FEMALE">Female</option>
                                <option value="OTHER">Other</option>
                            </select>
                        </div>
                    </div>
                </CardHeader>

                <CardContent>
                    <div className="overflow-x-auto">
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>UHID</TableHead>
                                    <TableHead>Patient Name</TableHead>
                                    <TableHead>Age / Gender</TableHead>
                                    <TableHead>Phone</TableHead>
                                    <TableHead>Address</TableHead>
                                    <TableHead>Emergency Contact</TableHead>
                                    <TableHead className="text-right">Actions</TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {visiblePatients.length === 0 ? (
                                    <TableRow>
                                        <TableCell colSpan={7}>
                                            {hasActiveFilters ? (
                                                <EmptyState
                                                    message="No patients match your current search or gender filter."
                                                    description="Try a different UHID, name, phone number, or reset the active filters."
                                                    actionLabel="Reset filters"
                                                    onAction={clearFilters}
                                                />
                                            ) : (
                                                <EmptyState
                                                    message="No patients registered yet."
                                                    description={
                                                        canWrite && showRegistrationForm
                                                            ? "Register your first patient using the New Patient Registration form above to generate a UHID."
                                                            : "Patients registered by reception or admin staff will appear here."
                                                    }
                                                    actionLabel={
                                                        canWrite && showRegistrationForm
                                                            ? "Register first patient"
                                                            : undefined
                                                    }
                                                    onAction={
                                                        canWrite && showRegistrationForm
                                                            ? () => focusElementById("fullName")
                                                            : undefined
                                                    }
                                                />
                                            )}
                                        </TableCell>
                                    </TableRow>
                                ) : (
                                    visiblePatients.map((p) => (
                                        <TableRow key={p.id}>
                                            <TableCell>
                                                <Badge variant="outline">{p.uhid}</Badge>
                                            </TableCell>
                                            <TableCell className="font-medium text-slate-900">
                                                <Link
                                                    href={`/patients/${p.id}`}
                                                    className="text-sky-700 hover:underline"
                                                >
                                                    {p.fullName}
                                                </Link>
                                            </TableCell>
                                            <TableCell>
                                                {p.age !== null ? `${p.age}y` : "—"} / {p.gender}
                                            </TableCell>
                                            <TableCell>{p.phone}</TableCell>
                                            <TableCell className="max-w-[220px] truncate" title={p.address}>
                                                {p.address}
                                            </TableCell>
                                            <TableCell>
                                                {p.emergencyContactName} ({p.emergencyContactPhone})
                                            </TableCell>
                                            <TableCell className="space-x-2 text-right whitespace-nowrap">
                                                <Link
                                                    href={`/patients/${p.id}`}
                                                    className="inline-flex h-8 items-center rounded-md px-2.5 text-sm font-medium text-slate-700 hover:bg-slate-100 hover:text-slate-900"
                                                >
                                                    Profile
                                                </Link>
                                                {canWrite && (
                                                        <Button
                                                            variant="outline"
                                                            size="sm"
                                                            disabled={deletingId === p.id}
                                                            onClick={() => openEdit(p)}
                                                        >
                                                            Edit
                                                        </Button>
                                                )}
                                                        {canDelete && (
                                                            <Button
                                                                variant="destructive"
                                                                size="sm"
                                                                disabled={deletingId === p.id}
                                                                onClick={() => handleDelete(p)}
                                                            >
                                                                {deletingId === p.id ? "Deleting..." : "Delete"}
                                                            </Button>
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

            <Dialog
                open={Boolean(editingPatient)}
                onOpenChange={(open) => {
                    if (!open) {
                        setEditingPatient(null);
                        setEditError(null);
                    }
                }}
            >
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Edit Patient ({editingPatient?.uhid})</DialogTitle>
                        <DialogDescription>Update patient demographics and contact details.</DialogDescription>
                    </DialogHeader>
                    <form noValidate onSubmit={handleUpdate} className="space-y-3">
                        {editError && (
                            <div
                                role="alert"
                                className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800"
                            >
                                {editError}
                            </div>
                        )}
                        <div className="space-y-1">
                            <Label htmlFor="edit-fullName">Full Name</Label>
                            <Input
                                id="edit-fullName"
                                required
                                value={editForm.fullName}
                                onChange={(e) => setEditForm({ ...editForm, fullName: e.target.value })}
                            />
                        </div>
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                            <div className="space-y-1">
                                <Label htmlFor="edit-age">Age</Label>
                                <Input
                                    id="edit-age"
                                    type="number"
                                    min={0}
                                    max={130}
                                    value={editForm.age}
                                    onChange={(e) => setEditForm({ ...editForm, age: e.target.value })}
                                />
                            </div>
                            <div className="space-y-1">
                                <Label htmlFor="edit-gender">Gender</Label>
                                <select
                                    id="edit-gender"
                                    value={editForm.gender}
                                    onChange={(e) => setEditForm({ ...editForm, gender: e.target.value as Gender })}
                                    className="flex h-10 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                                >
                                    <option value="MALE">Male</option>
                                    <option value="FEMALE">Female</option>
                                    <option value="OTHER">Other</option>
                                </select>
                            </div>
                        </div>
                        <div className="space-y-1">
                            <Label htmlFor="edit-phone">Phone</Label>
                            <Input
                                id="edit-phone"
                                required
                                value={editForm.phone}
                                onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                            />
                        </div>
                        <div className="space-y-1">
                            <Label htmlFor="edit-address">Address</Label>
                            <Input
                                id="edit-address"
                                required
                                value={editForm.address}
                                onChange={(e) => setEditForm({ ...editForm, address: e.target.value })}
                            />
                        </div>
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                            <div className="space-y-1">
                                <Label htmlFor="edit-ecName">Emergency Name</Label>
                                <Input
                                    id="edit-ecName"
                                    required
                                    value={editForm.emergencyContactName}
                                    onChange={(e) =>
                                        setEditForm({ ...editForm, emergencyContactName: e.target.value })
                                    }
                                />
                            </div>
                            <div className="space-y-1">
                                <Label htmlFor="edit-ecPhone">Emergency Phone</Label>
                                <Input
                                    id="edit-ecPhone"
                                    required
                                    value={editForm.emergencyContactPhone}
                                    onChange={(e) =>
                                        setEditForm({ ...editForm, emergencyContactPhone: e.target.value })
                                    }
                                />
                            </div>
                        </div>
                        <DialogFooter>
                            <Button type="button" variant="outline" onClick={() => setEditingPatient(null)}>
                                Cancel
                            </Button>
                            <Button type="submit" disabled={savingEdit}>
                                {savingEdit ? "Saving..." : "Save Changes"}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </div>
    );
}
