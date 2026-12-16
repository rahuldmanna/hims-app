"use client";

import { useMemo, useState, type FormEvent } from "react";
import type { Bed, BedStatus, UserRole, Ward } from "@prisma/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { EmptyState, focusElementById } from "@/components/empty-state";
import { createBedSchema, createWardSchema } from "@/lib/validators/bed";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";

export type BedWithRelations = Bed & {
    ward: Pick<Ward, "id" | "name" | "floor" | "wardType">;
    admissions: Array<{
        id: string;
        patient: { uhid: string; fullName: string };
    }>;
};

interface BedsManagerProps {
    initialWards: Array<Pick<Ward, "id" | "name" | "floor" | "wardType">>;
    initialBeds: BedWithRelations[];
    role: UserRole;
}

function getBedBadgeClass(status: BedStatus): string {
    switch (status) {
        case "AVAILABLE":
            return "border-emerald-200 bg-emerald-50 text-emerald-700";
        case "OCCUPIED":
            return "border-rose-200 bg-rose-50 text-rose-700";
        case "CLEANING":
            return "border-amber-200 bg-amber-50 text-amber-800";
        case "MAINTENANCE":
            return "border-slate-300 bg-slate-100 text-slate-700";
    }
}

export function BedsManager({ initialWards, initialBeds, role }: BedsManagerProps) {
    const [wards, setWards] = useState(initialWards);
    const [beds, setBeds] = useState<BedWithRelations[]>(initialBeds);

    const [wardForm, setWardForm] = useState({
        name: "",
        floor: "",
        wardType: "General",
    });
    const [creatingWard, setCreatingWard] = useState(false);

    const [bedForm, setBedForm] = useState({
        wardId: initialWards[0]?.id ?? "",
        bedNumber: "",
        bedType: "Standard",
        status: "AVAILABLE" as "AVAILABLE" | "CLEANING" | "MAINTENANCE",
    });
    const [creatingBed, setCreatingBed] = useState(false);

    const [wardFilter, setWardFilter] = useState("ALL");
    const [statusFilter, setStatusFilter] = useState<"ALL" | BedStatus>("ALL");
    const [updatingBedAction, setUpdatingBedAction] = useState<{
        id: string;
        target: BedStatus;
    } | null>(null);
    const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(
        null
    );

    const canCreateWard = role === "ADMIN";
    const canManageBeds = role === "ADMIN" || role === "RECEPTION";

    const summary = useMemo(() => {
        return {
            total: beds.length,
            available: beds.filter((b) => b.status === "AVAILABLE").length,
            occupied: beds.filter((b) => b.status === "OCCUPIED").length,
            unavailable: beds.filter((b) => b.status === "CLEANING" || b.status === "MAINTENANCE").length,
        };
    }, [beds]);

    const hasActiveFilters = wardFilter !== "ALL" || statusFilter !== "ALL";

    function clearFilters() {
        setWardFilter("ALL");
        setStatusFilter("ALL");
    }

    const visibleBeds = useMemo(() => {
        return beds.filter((b) => {
            const matchesWard = wardFilter === "ALL" || b.wardId === wardFilter;
            const matchesStatus = statusFilter === "ALL" || b.status === statusFilter;
            return matchesWard && matchesStatus;
        });
    }, [beds, wardFilter, statusFilter]);

    async function handleCreateWard(e: FormEvent<HTMLFormElement>) {
        e.preventDefault();
        setFeedback(null);

        const parsed = createWardSchema.safeParse(wardForm);
        if (!parsed.success) {
            setFeedback({
                type: "error",
                text: parsed.error.issues[0]?.message ?? "Please fill in all required ward fields",
            });
            return;
        }

        setCreatingWard(true);

        try {
            const res = await fetch("/api/wards", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(parsed.data),
            });

            const data = await res.json();
            if (!res.ok) {
                setFeedback({ type: "error", text: data.error ?? "Failed to create ward" });
                setCreatingWard(false);
                return;
            }

            const nextWards = [...wards, data.ward].sort((a, b) => a.name.localeCompare(b.name));
            setWards(nextWards);
            if (!bedForm.wardId) {
                setBedForm((prev) => ({ ...prev, wardId: data.ward.id }));
            }
            setWardForm({ name: "", floor: "", wardType: "General" });
            setFeedback({ type: "success", text: `Created ward ${data.ward.name}` });
        } catch {
            setFeedback({ type: "error", text: "Network error while creating ward" });
        } finally {
            setCreatingWard(false);
        }
    }

    async function handleCreateBed(e: FormEvent<HTMLFormElement>) {
        e.preventDefault();
        setFeedback(null);

        const parsed = createBedSchema.safeParse(bedForm);
        if (!parsed.success) {
            setFeedback({
                type: "error",
                text: parsed.error.issues[0]?.message ?? "Please fill in all required bed fields",
            });
            return;
        }

        setCreatingBed(true);

        try {
            const res = await fetch("/api/beds", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(parsed.data),
            });

            const data = await res.json();
            if (!res.ok) {
                setFeedback({ type: "error", text: data.error ?? "Failed to add bed" });
                setCreatingBed(false);
                return;
            }

            setBeds((prev) => [...prev, data.bed]);
            setBedForm((prev) => ({ ...prev, bedNumber: "" }));
            setFeedback({
                type: "success",
                text: `Added bed ${data.bed.bedNumber} in ${data.bed.ward.name}`,
            });
        } catch {
            setFeedback({ type: "error", text: "Network error while adding bed" });
        } finally {
            setCreatingBed(false);
        }
    }

    async function handleBedStatusChange(bedId: string, nextStatus: BedStatus) {
        if (updatingBedAction?.id === bedId) return;
        setFeedback(null);
        setUpdatingBedAction({ id: bedId, target: nextStatus });

        try {
            const res = await fetch(`/api/beds/${bedId}/status`, {
                method: "PATCH",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ status: nextStatus }),
            });

            const data = await res.json();
            if (!res.ok) {
                setFeedback({ type: "error", text: data.error ?? "Failed to update bed status" });
                return;
            }

            setBeds((prev) => prev.map((b) => (b.id === bedId ? data.bed : b)));
            setFeedback({
                type: "success",
                text: `Updated bed ${data.bed.bedNumber} to ${data.bed.status}`,
            });
        } catch {
            setFeedback({ type: "error", text: "Network error while updating bed status" });
        } finally {
            setUpdatingBedAction(null);
        }
    }

    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
                    Wards & Bed Management
                </h1>
                <p className="text-sm text-slate-600">
                    Monitor live bed occupancy, create hospital wards/beds, and manage cleaning or maintenance
                    states.
                </p>
            </div>

            {/* Occupancy Summary Cards */}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <Card>
                    <CardHeader className="pb-2">
                        <CardDescription>Total Beds</CardDescription>
                        <CardTitle className="text-2xl">{summary.total}</CardTitle>
                    </CardHeader>
                </Card>
                <Card>
                    <CardHeader className="pb-2">
                        <CardDescription>Available</CardDescription>
                        <CardTitle className="text-2xl text-emerald-700">{summary.available}</CardTitle>
                    </CardHeader>
                </Card>
                <Card>
                    <CardHeader className="pb-2">
                        <CardDescription>Occupied</CardDescription>
                        <CardTitle className="text-2xl text-rose-700">{summary.occupied}</CardTitle>
                    </CardHeader>
                </Card>
                <Card>
                    <CardHeader className="pb-2">
                        <CardDescription>Cleaning / Maintenance</CardDescription>
                        <CardTitle className="text-2xl text-amber-700">{summary.unavailable}</CardTitle>
                    </CardHeader>
                </Card>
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

            {(canCreateWard || canManageBeds) && (
                <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
                    {canCreateWard && (
                        <Card>
                            <CardHeader>
                                <CardTitle>Create Ward</CardTitle>
                                <CardDescription>Add a new inpatient ward or wing.</CardDescription>
                            </CardHeader>
                            <CardContent>
                                <form noValidate onSubmit={handleCreateWard} className="space-y-3">
                                    <div className="space-y-1.5">
                                        <Label htmlFor="ward-name">Ward Name *</Label>
                                        <Input
                                            id="ward-name"
                                            required
                                            value={wardForm.name}
                                            onChange={(e) => setWardForm({ ...wardForm, name: e.target.value })}
                                            placeholder="General Ward A"
                                        />
                                    </div>
                                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                                        <div className="space-y-1.5">
                                            <Label htmlFor="ward-type">Ward Type *</Label>
                                            <Input
                                                id="ward-type"
                                                required
                                                value={wardForm.wardType}
                                                onChange={(e) => setWardForm({ ...wardForm, wardType: e.target.value })}
                                                placeholder="General / ICU / Private"
                                            />
                                        </div>
                                        <div className="space-y-1.5">
                                            <Label htmlFor="ward-floor">Floor</Label>
                                            <Input
                                                id="ward-floor"
                                                value={wardForm.floor}
                                                onChange={(e) => setWardForm({ ...wardForm, floor: e.target.value })}
                                                placeholder="2nd Floor"
                                            />
                                        </div>
                                    </div>
                                    <Button type="submit" disabled={creatingWard}>
                                        {creatingWard ? "Creating..." : "Create Ward"}
                                    </Button>
                                </form>
                            </CardContent>
                        </Card>
                    )}

                    {canManageBeds && (
                        <Card>
                            <CardHeader>
                                <CardTitle>Add Bed</CardTitle>
                                <CardDescription>Register a bed inside an existing ward.</CardDescription>
                            </CardHeader>
                            <CardContent>
                                <form noValidate onSubmit={handleCreateBed} className="space-y-3">
                                    <div className="space-y-1.5">
                                        <Label htmlFor="bed-ward">Ward *</Label>
                                        <select
                                            id="bed-ward"
                                            required
                                            value={bedForm.wardId}
                                            onChange={(e) => setBedForm({ ...bedForm, wardId: e.target.value })}
                                            className="flex h-10 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                                        >
                                            {wards.length === 0 && <option value="">Create a ward first</option>}
                                            {wards.map((w) => (
                                                <option key={w.id} value={w.id}>
                                                    {w.name} ({w.wardType})
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                                        <div className="space-y-1.5">
                                            <Label htmlFor="bed-number">Bed No. *</Label>
                                            <Input
                                                id="bed-number"
                                                required
                                                value={bedForm.bedNumber}
                                                onChange={(e) => setBedForm({ ...bedForm, bedNumber: e.target.value })}
                                                placeholder="A-101"
                                            />
                                        </div>
                                        <div className="space-y-1.5">
                                            <Label htmlFor="bed-type">Bed Type *</Label>
                                            <Input
                                                id="bed-type"
                                                required
                                                value={bedForm.bedType}
                                                onChange={(e) => setBedForm({ ...bedForm, bedType: e.target.value })}
                                                placeholder="Standard / ICU"
                                            />
                                        </div>
                                        <div className="space-y-1.5">
                                            <Label htmlFor="bed-status">Initial Status</Label>
                                            <select
                                                id="bed-status"
                                                value={bedForm.status}
                                                onChange={(e) =>
                                                    setBedForm({
                                                        ...bedForm,
                                                        status: e.target.value as "AVAILABLE" | "CLEANING" | "MAINTENANCE",
                                                    })
                                                }
                                                className="flex h-10 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                                            >
                                                <option value="AVAILABLE">Available</option>
                                                <option value="CLEANING">Cleaning</option>
                                                <option value="MAINTENANCE">Maintenance</option>
                                            </select>
                                        </div>
                                    </div>
                                    <Button type="submit" disabled={creatingBed || wards.length === 0}>
                                        {creatingBed ? "Adding..." : "Add Bed"}
                                    </Button>
                                </form>
                            </CardContent>
                        </Card>
                    )}
                </div>
            )}

            <Card>
                <CardHeader className="space-y-4">
                    <div>
                        <CardTitle>Bed Inventory ({visibleBeds.length})</CardTitle>
                        <CardDescription>Filter by ward or operational status.</CardDescription>
                    </div>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <select
                            aria-label="Filter beds by ward"
                            value={wardFilter}
                            onChange={(e) => setWardFilter(e.target.value)}
                            className="flex h-10 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                        >
                            <option value="ALL">All Wards</option>
                            {wards.map((w) => (
                                <option key={w.id} value={w.id}>
                                    {w.name}
                                </option>
                            ))}
                        </select>

                        <select
                            aria-label="Filter beds by status"
                            value={statusFilter}
                            onChange={(e) => setStatusFilter(e.target.value as "ALL" | BedStatus)}
                            className="flex h-10 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                        >
                            <option value="ALL">All Statuses</option>
                            <option value="AVAILABLE">Available</option>
                            <option value="OCCUPIED">Occupied</option>
                            <option value="CLEANING">Cleaning</option>
                            <option value="MAINTENANCE">Maintenance</option>
                        </select>
                    </div>
                </CardHeader>

                <CardContent>
                    <div className="overflow-x-auto">
                        <Table>
                            <TableHeader>
                                <TableRow>
                                    <TableHead>Ward</TableHead>
                                    <TableHead>Bed Number</TableHead>
                                    <TableHead>Type</TableHead>
                                    <TableHead>Status</TableHead>
                                    <TableHead>Current Occupant</TableHead>
                                    {canManageBeds && <TableHead className="text-right">Status Controls</TableHead>}
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {visibleBeds.length === 0 ? (
                                    <TableRow>
                                        <TableCell colSpan={canManageBeds ? 6 : 5}>
                                            {hasActiveFilters ? (
                                                <EmptyState
                                                    message="No beds match the selected ward or status filter."
                                                    description="Clear the ward or status filters to inspect all hospital beds."
                                                    actionLabel="Reset filters"
                                                    onAction={clearFilters}
                                                />
                                            ) : wards.length === 0 ? (
                                                <EmptyState
                                                    message="No wards or beds created yet."
                                                    description={
                                                        canCreateWard
                                                            ? "Create a ward first using the Create Ward form above, then add beds to it."
                                                            : "An administrator must create a ward before beds can be added."
                                                    }
                                                    actionLabel={canCreateWard ? "Create first ward" : undefined}
                                                    onAction={
                                                        canCreateWard
                                                            ? () => focusElementById("ward-name")
                                                            : undefined
                                                    }
                                                />
                                            ) : (
                                                <EmptyState
                                                    message="No beds added yet."
                                                    description={
                                                        canManageBeds
                                                            ? "Use the Add Bed form above to register beds inside an existing ward."
                                                            : "Hospital beds will appear here once registered by reception or admin."
                                                    }
                                                    actionLabel={canManageBeds ? "Add first bed" : undefined}
                                                    onAction={
                                                        canManageBeds
                                                            ? () => focusElementById("bed-number")
                                                            : undefined
                                                    }
                                                />
                                            )}
                                        </TableCell>
                                    </TableRow>
                                ) : (
                                    visibleBeds.map((bed) => {
                                        const occupant = bed.admissions[0]?.patient;
                                        return (
                                            <TableRow key={bed.id}>
                                                <TableCell className="font-medium">
                                                    {bed.ward.name}
                                                    {bed.ward.floor ? (
                                                        <span className="ml-1 text-xs text-slate-500">({bed.ward.floor})</span>
                                                    ) : null}
                                                </TableCell>
                                                <TableCell>{bed.bedNumber}</TableCell>
                                                <TableCell>{bed.bedType}</TableCell>
                                                <TableCell>
                                                    <Badge variant="outline" className={getBedBadgeClass(bed.status)}>
                                                        {bed.status}
                                                    </Badge>
                                                </TableCell>
                                                <TableCell>
                                                    {occupant ? (
                                                        <span>
                                                            {occupant.fullName}{" "}
                                                            <span className="text-xs text-slate-500">({occupant.uhid})</span>
                                                        </span>
                                                    ) : (
                                                        <span className="text-slate-400">—</span>
                                                    )}
                                                </TableCell>
                                                {canManageBeds && (
                                                    <TableCell className="space-x-1.5 text-right whitespace-nowrap">
                                                        {bed.status === "OCCUPIED" ? (
                                                            <span className="text-xs text-slate-400">
                                                                Managed by IPD Discharge
                                                            </span>
                                                        ) : (
                                                                (["AVAILABLE", "CLEANING", "MAINTENANCE"] as const).map((target) => {
                                                                    const isUpdatingRow = updatingBedAction?.id === bed.id;
                                                                    const isUpdatingTarget =
                                                                        isUpdatingRow && updatingBedAction.target === target;
                                                                    return (
                                                                        <Button
                                                                            key={target}
                                                                            variant={bed.status === target ? "secondary" : "outline"}
                                                                            size="sm"
                                                                            disabled={bed.status === target || isUpdatingRow}
                                                                            onClick={() => handleBedStatusChange(bed.id, target)}
                                                                        >
                                                                            {isUpdatingTarget ? "Updating..." : target}
                                                                        </Button>
                                                                    );
                                                                })
                                                        )}
                                                    </TableCell>
                                                )}
                                            </TableRow>
                                        );
                                    })
                                )}
                            </TableBody>
                        </Table>
                    </div>
                </CardContent>
            </Card>
        </div>
    );
}
