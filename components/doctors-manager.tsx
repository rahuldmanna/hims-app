"use client";

import { useMemo, useState, type FormEvent } from "react";
import type { Doctor, UserRole } from "@prisma/client";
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

interface DoctorsManagerProps {
    initialDoctors: Doctor[];
    role: UserRole;
}

const EMPTY_FORM = {
    name: "",
    department: "",
    speciality: "",
    availability: "Mon–Sat, 09:00–14:00",
};

export function DoctorsManager({ initialDoctors, role }: DoctorsManagerProps) {
    const [doctors, setDoctors] = useState<Doctor[]>(initialDoctors);
    const [departmentFilter, setDepartmentFilter] = useState("ALL");
    const [searchQuery, setSearchQuery] = useState("");

    const [form, setForm] = useState(EMPTY_FORM);
    const [submitting, setSubmitting] = useState(false);
    const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(
        null
    );

    const [editingDoctor, setEditingDoctor] = useState<Doctor | null>(null);
    const [editForm, setEditForm] = useState({
        name: "",
        department: "",
        speciality: "",
        availability: "",
        active: true,
    });
    const [savingEdit, setSavingEdit] = useState(false);

    const canManage = role === "ADMIN" || role === "RECEPTION";

    const departments = useMemo(() => {
        const unique = new Set(doctors.map((d) => d.department).filter(Boolean));
        return Array.from(unique).sort();
    }, [doctors]);

    const visibleDoctors = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        return doctors.filter((doc) => {
            const matchesDept = departmentFilter === "ALL" || doc.department === departmentFilter;
            const matchesQuery =
                !q ||
                doc.name.toLowerCase().includes(q) ||
                doc.department.toLowerCase().includes(q) ||
                doc.speciality.toLowerCase().includes(q) ||
                doc.availability.toLowerCase().includes(q);
            return matchesDept && matchesQuery;
        });
    }, [doctors, departmentFilter, searchQuery]);

    async function handleCreate(e: FormEvent<HTMLFormElement>) {
        e.preventDefault();
        setFeedback(null);
        setSubmitting(true);

        try {
            const res = await fetch("/api/doctors", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(form),
            });

            const data = await res.json();
            if (!res.ok) {
                setFeedback({ type: "error", text: data.error ?? "Failed to add doctor profile" });
                setSubmitting(false);
                return;
            }

            setDoctors((prev) => [data.doctor, ...prev]);
            setForm(EMPTY_FORM);
            setFeedback({ type: "success", text: `Added ${data.doctor.name} (${data.doctor.department})` });
        } catch {
            setFeedback({ type: "error", text: "Network error while creating doctor profile" });
        } finally {
            setSubmitting(false);
        }
    }

    function openEdit(doc: Doctor) {
        setEditingDoctor(doc);
        setEditForm({
            name: doc.name,
            department: doc.department,
            speciality: doc.speciality,
            availability: doc.availability,
            active: doc.active,
        });
    }

    async function handleUpdate(e: FormEvent<HTMLFormElement>) {
        e.preventDefault();
        if (!editingDoctor) return;
        setSavingEdit(true);
        setFeedback(null);

        try {
            const res = await fetch(`/api/doctors/${editingDoctor.id}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(editForm),
            });

            const data = await res.json();
            if (!res.ok) {
                setFeedback({ type: "error", text: data.error ?? "Failed to update doctor" });
                setSavingEdit(false);
                return;
            }

            setDoctors((prev) =>
                prev.map((item) => (item.id === editingDoctor.id ? data.doctor : item))
            );
            setEditingDoctor(null);
            setFeedback({ type: "success", text: `Updated profile for ${data.doctor.name}` });
        } catch {
            setFeedback({ type: "error", text: "Network error while updating doctor" });
        } finally {
            setSavingEdit(false);
        }
    }

    async function toggleActive(doc: Doctor) {
        setFeedback(null);
        try {
            const res = await fetch(`/api/doctors/${doc.id}`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ active: !doc.active }),
            });

            const data = await res.json();
            if (!res.ok) {
                setFeedback({ type: "error", text: data.error ?? "Failed to toggle availability status" });
                return;
            }

            setDoctors((prev) => prev.map((item) => (item.id === doc.id ? data.doctor : item)));
            setFeedback({
                type: "success",
                text: `${data.doctor.name} is now ${data.doctor.active ? "Active" : "Inactive"}`,
            });
        } catch {
            setFeedback({ type: "error", text: "Network error while updating status" });
        }
    }

    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
                    Doctors & Availability
                </h1>
                <p className="text-sm text-slate-600">
                    Manage doctor profiles, departments, specialities, and OPD availability schedules.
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

            {canManage && (
                <Card>
                    <CardHeader>
                        <CardTitle>Add Doctor Profile</CardTitle>
                        <CardDescription>
                            Create a doctor record with department, speciality, and consultation slot windows.
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        <form onSubmit={handleCreate} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                            <div className="space-y-1.5">
                                <Label htmlFor="doc-name">Doctor Name *</Label>
                                <Input
                                    id="doc-name"
                                    required
                                    value={form.name}
                                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                                    placeholder="Dr. Kavita Nair"
                                />
                            </div>

                            <div className="space-y-1.5">
                                <Label htmlFor="doc-department">Department *</Label>
                                <Input
                                    id="doc-department"
                                    required
                                    value={form.department}
                                    onChange={(e) => setForm({ ...form, department: e.target.value })}
                                    placeholder="General Medicine"
                                />
                            </div>

                            <div className="space-y-1.5">
                                <Label htmlFor="doc-speciality">Speciality *</Label>
                                <Input
                                    id="doc-speciality"
                                    required
                                    value={form.speciality}
                                    onChange={(e) => setForm({ ...form, speciality: e.target.value })}
                                    placeholder="Internal Medicine"
                                />
                            </div>

                            <div className="space-y-1.5">
                                <Label htmlFor="doc-availability">Availability *</Label>
                                <Input
                                    id="doc-availability"
                                    required
                                    value={form.availability}
                                    onChange={(e) => setForm({ ...form, availability: e.target.value })}
                                    placeholder="Mon–Sat, 09:00–14:00"
                                />
                            </div>

                            <div className="sm:col-span-2 lg:col-span-4">
                                <Button type="submit" disabled={submitting}>
                                    {submitting ? "Saving..." : "Add Doctor"}
                                </Button>
                            </div>
                        </form>
                    </CardContent>
                </Card>
            )}

            <Card>
                <CardHeader className="space-y-4">
                    <div>
                        <CardTitle>Doctor Directory ({visibleDoctors.length})</CardTitle>
                        <CardDescription>Filter by department or search by name and speciality.</CardDescription>
                    </div>
                    <div className="grid gap-3 sm:grid-cols-3">
                        <Input
                            aria-label="Search doctors"
                            className="sm:col-span-2"
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            placeholder="Search doctor name, speciality, or schedule..."
                        />
                        <select
                            aria-label="Filter by department"
                            value={departmentFilter}
                            onChange={(e) => setDepartmentFilter(e.target.value)}
                            className="flex h-10 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                        >
                            <option value="ALL">All Departments</option>
                            {departments.map((dept) => (
                                <option key={dept} value={dept}>
                                    {dept}
                                </option>
                            ))}
                        </select>
                    </div>
                </CardHeader>

                <CardContent>
                    <div className="overflow-x-auto">
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Name</TableHead>
                                    <TableHead>Department</TableHead>
                                    <TableHead>Speciality</TableHead>
                                    <TableHead>Availability</TableHead>
                                    <TableHead>Status</TableHead>
                                    {canManage && <TableHead className="text-right">Actions</TableHead>}
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {visibleDoctors.length === 0 ? (
                                    <TableRow>
                                        <TableCell colSpan={6} className="py-8 text-center text-slate-500">
                                            No doctors match the current criteria.
                                        </TableCell>
                                    </TableRow>
                                ) : (
                                    visibleDoctors.map((doc) => (
                                        <TableRow key={doc.id}>
                                            <TableCell className="font-medium text-slate-900">{doc.name}</TableCell>
                                            <TableCell>{doc.department}</TableCell>
                                            <TableCell>{doc.speciality}</TableCell>
                                            <TableCell>{doc.availability}</TableCell>
                                            <TableCell>
                                                <Badge variant={doc.active ? "secondary" : "outline"}>
                                                    {doc.active ? "Active" : "Inactive"}
                                                </Badge>
                                            </TableCell>
                                            {canManage && (
                                                <TableCell className="space-x-2 text-right">
                                                    <Button variant="outline" size="sm" onClick={() => openEdit(doc)}>
                                                        Edit
                                                    </Button>
                                                    <Button variant="ghost" size="sm" onClick={() => toggleActive(doc)}>
                                                        {doc.active ? "Deactivate" : "Activate"}
                                                    </Button>
                                                </TableCell>
                                            )}
                                        </TableRow>
                                    ))
                                )}
                            </TableBody>
                        </Table>
                    </div>
                </CardContent>
            </Card>

            <Dialog open={Boolean(editingDoctor)} onOpenChange={(open) => !open && setEditingDoctor(null)}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Edit Doctor Profile</DialogTitle>
                        <DialogDescription>Update department, speciality, and availability.</DialogDescription>
                    </DialogHeader>
                    <form onSubmit={handleUpdate} className="space-y-3">
                        <div className="space-y-1">
                            <Label htmlFor="edit-doc-name">Name</Label>
                            <Input
                                id="edit-doc-name"
                                required
                                value={editForm.name}
                                onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                            />
                        </div>
                        <div className="space-y-1">
                            <Label htmlFor="edit-doc-dept">Department</Label>
                            <Input
                                id="edit-doc-dept"
                                required
                                value={editForm.department}
                                onChange={(e) => setEditForm({ ...editForm, department: e.target.value })}
                            />
                        </div>
                        <div className="space-y-1">
                            <Label htmlFor="edit-doc-spec">Speciality</Label>
                            <Input
                                id="edit-doc-spec"
                                required
                                value={editForm.speciality}
                                onChange={(e) => setEditForm({ ...editForm, speciality: e.target.value })}
                            />
                        </div>
                        <div className="space-y-1">
                            <Label htmlFor="edit-doc-avail">Availability</Label>
                            <Input
                                id="edit-doc-avail"
                                required
                                value={editForm.availability}
                                onChange={(e) => setEditForm({ ...editForm, availability: e.target.value })}
                            />
                        </div>
                        <DialogFooter>
                            <Button type="button" variant="outline" onClick={() => setEditingDoctor(null)}>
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
