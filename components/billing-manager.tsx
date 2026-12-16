"use client";

import { useState, type FormEvent } from "react";
import type {
    Admission,
    Bill,
    BillCategory,
    BillItem,
    Patient,
    Payment,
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
import { formatPaise } from "@/lib/billing";

export type BillWithDetails = Bill & {
    patient: Pick<Patient, "id" | "uhid" | "fullName" | "phone">;
    admission?: {
        id: string;
        status: string;
        ward: { name: string };
        bed: { bedNumber: string };
    } | null;
    items: BillItem[];
    payments: Payment[];
};

interface BillingManagerProps {
    initialBills: BillWithDetails[];
    patients: Pick<Patient, "id" | "uhid" | "fullName">[];
    admissions: Array<
        Pick<Admission, "id" | "patientId" | "status"> & {
            ward: { name: string };
            bed: { bedNumber: string };
        }
    >;
    role: UserRole;
}

export function BillingManager({
    initialBills,
    patients,
    admissions,
    role,
}: BillingManagerProps) {
    const [bills, setBills] = useState<BillWithDetails[]>(initialBills);
    const [selectedBillId, setSelectedBillId] = useState<string>(initialBills[0]?.id ?? "");

    const [newBillPatientId, setNewBillPatientId] = useState(patients[0]?.id ?? "");
    const [newBillAdmissionId, setNewBillAdmissionId] = useState("");
    const [newBillDiscountRupees, setNewBillDiscountRupees] = useState("0");
    const [creatingBill, setCreatingBill] = useState(false);

    const [itemForm, setItemForm] = useState({
        category: "ROOM_BED" as BillCategory,
        description: "",
        quantity: "1",
        unitPriceRupees: "",
    });
    const [addingItem, setAddingItem] = useState(false);
    const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(
        null
    );

    const canWrite = role === "ADMIN" || role === "RECEPTION" || role === "BILLING";
    const activeBill = bills.find((b) => b.id === selectedBillId) ?? bills[0] ?? null;

    const patientAdmissions = admissions.filter((a) => a.patientId === newBillPatientId);

    async function handleCreateBill(e: FormEvent<HTMLFormElement>) {
        e.preventDefault();
        setFeedback(null);
        setCreatingBill(true);

        try {
            const discountPaise = Math.round((Number(newBillDiscountRupees) || 0) * 100);
            const res = await fetch("/api/bills", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    patientId: newBillPatientId,
                    admissionId: newBillAdmissionId || undefined,
                    discountPaise,
                }),
            });

            const data = await res.json();
            if (!res.ok) {
                setFeedback({ type: "error", text: data.error ?? "Failed to create bill" });
                setCreatingBill(false);
                return;
            }

            setBills((prev) => [data.bill, ...prev]);
            setSelectedBillId(data.bill.id);
            setNewBillDiscountRupees("0");
            setNewBillAdmissionId("");
            setFeedback({ type: "success", text: `Created bill ${data.bill.billNumber}` });
        } catch {
            setFeedback({ type: "error", text: "Network error while creating bill" });
        } finally {
            setCreatingBill(false);
        }
    }

    async function handleAddItem(e: FormEvent<HTMLFormElement>) {
        e.preventDefault();
        if (!activeBill) return;
        setFeedback(null);
        setAddingItem(true);

        try {
            const unitPricePaise = Math.round(Number(itemForm.unitPriceRupees) * 100);
            const quantity = Number(itemForm.quantity);

            const res = await fetch(`/api/bills/${activeBill.id}/items`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    category: itemForm.category,
                    description: itemForm.description,
                    quantity,
                    unitPricePaise,
                }),
            });

            const data = await res.json();
            if (!res.ok) {
                setFeedback({ type: "error", text: data.error ?? "Failed to add bill item" });
                setAddingItem(false);
                return;
            }

            setBills((prev) => prev.map((b) => (b.id === activeBill.id ? data.bill : b)));
            setItemForm({
                category: "OTHER",
                description: "",
                quantity: "1",
                unitPriceRupees: "",
            });
            setFeedback({ type: "success", text: `Added charge to ${data.bill.billNumber}` });
        } catch {
            setFeedback({ type: "error", text: "Network error while adding item" });
        } finally {
            setAddingItem(false);
        }
    }

    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
                    Billing & Itemized Charges
                </h1>
                <p className="text-sm text-slate-600">
                    Create patient bills and add itemized room/bed, consultation, procedure, lab, or other
                    charges calculated in integer paise.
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

            {canWrite && (
                <Card>
                    <CardHeader>
                        <CardTitle>Create New Bill</CardTitle>
                        <CardDescription>
                            Link a bill to a patient and optionally attach an IPD admission.
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        <form onSubmit={handleCreateBill} className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                            <div className="space-y-1.5">
                                <Label htmlFor="bill-patient">Patient *</Label>
                                <select
                                    id="bill-patient"
                                    required
                                    value={newBillPatientId}
                                    onChange={(e) => {
                                        setNewBillPatientId(e.target.value);
                                        setNewBillAdmissionId("");
                                    }}
                                    className="flex h-10 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                                >
                                    {patients.map((p) => (
                                        <option key={p.id} value={p.id}>
                                            {p.uhid} — {p.fullName}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div className="space-y-1.5">
                                <Label htmlFor="bill-admission">Linked Admission (Optional)</Label>
                                <select
                                    id="bill-admission"
                                    value={newBillAdmissionId}
                                    onChange={(e) => setNewBillAdmissionId(e.target.value)}
                                    className="flex h-10 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
                                >
                                    <option value="">OPD / General Bill</option>
                                    {patientAdmissions.map((a) => (
                                        <option key={a.id} value={a.id}>
                                            {a.ward.name} — Bed {a.bed.bedNumber} ({a.status})
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div className="space-y-1.5">
                                <Label htmlFor="bill-discount">Discount (₹)</Label>
                                <Input
                                    id="bill-discount"
                                    type="number"
                                    min={0}
                                    step="0.01"
                                    value={newBillDiscountRupees}
                                    onChange={(e) => setNewBillDiscountRupees(e.target.value)}
                                />
                            </div>

                            <div className="flex items-end">
                                <Button type="submit" className="w-full" disabled={creatingBill || !newBillPatientId}>
                                    {creatingBill ? "Creating..." : "Create Bill"}
                                </Button>
                            </div>
                        </form>
                    </CardContent>
                </Card>
            )}

            <div className="grid gap-6 lg:grid-cols-3">
                {/* Bills List */}
                <Card className="lg:col-span-1">
                    <CardHeader>
                        <CardTitle>Bills ({bills.length})</CardTitle>
                        <CardDescription>Select a bill to inspect or add line items.</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-2">
                        {bills.length === 0 ? (
                            <p className="text-sm text-slate-500">No bills created yet.</p>
                        ) : (
                            bills.map((bill) => (
                                <button
                                    key={bill.id}
                                    type="button"
                                    onClick={() => setSelectedBillId(bill.id)}
                                    className={`w-full rounded-md border p-3 text-left transition-colors ${activeBill?.id === bill.id
                                            ? "border-sky-500 bg-sky-50/60"
                                            : "border-slate-200 bg-white hover:bg-slate-50"
                                        }`}
                                >
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="text-sm font-semibold text-slate-900">{bill.billNumber}</span>
                                        <Badge variant="outline">{bill.paymentStatus}</Badge>
                                    </div>
                                    <p className="mt-1 text-xs text-slate-600">
                                        {bill.patient.fullName} ({bill.patient.uhid})
                                    </p>
                                    <p className="mt-1 text-xs font-medium text-slate-800">
                                        Total: {formatPaise(bill.totalPaise)} · Due: {formatPaise(bill.balancePaise)}
                                    </p>
                                </button>
                            ))
                        )}
                    </CardContent>
                </Card>

                {/* Active Bill Line Items & Totals */}
                <Card className="lg:col-span-2">
                    <CardHeader>
                        <CardTitle>
                            {activeBill ? `Line Items — ${activeBill.billNumber}` : "Bill Details"}
                        </CardTitle>
                        {activeBill && (
                            <CardDescription>
                                Patient: {activeBill.patient.fullName} ({activeBill.patient.uhid})
                                {activeBill.admission
                                    ? ` · ${activeBill.admission.ward.name} / Bed ${activeBill.admission.bed.bedNumber}`
                                    : ""}
                            </CardDescription>
                        )}
                    </CardHeader>

                    <CardContent className="space-y-6">
                        {!activeBill ? (
                            <p className="text-sm text-slate-500">Create or select a bill to add charges.</p>
                        ) : (
                            <>
                                {canWrite && (
                                    <form
                                        onSubmit={handleAddItem}
                                        className="grid gap-3 rounded-lg border bg-slate-50 p-4 sm:grid-cols-2 lg:grid-cols-5"
                                    >
                                        <div className="space-y-1">
                                            <Label htmlFor="item-category">Category</Label>
                                            <select
                                                id="item-category"
                                                value={itemForm.category}
                                                onChange={(e) =>
                                                    setItemForm({ ...itemForm, category: e.target.value as BillCategory })
                                                }
                                                className="flex h-10 w-full rounded-md border border-slate-300 bg-white px-2.5 py-2 text-sm"
                                            >
                                                <option value="ROOM_BED">Room / Bed</option>
                                                <option value="CONSULTATION">Consultation</option>
                                                <option value="PROCEDURE">Procedure</option>
                                                <option value="LAB">Lab</option>
                                                <option value="PHARMACY">Pharmacy</option>
                                                <option value="OTHER">Other</option>
                                            </select>
                                        </div>

                                        <div className="space-y-1 lg:col-span-2">
                                            <Label htmlFor="item-desc">Description *</Label>
                                            <Input
                                                id="item-desc"
                                                required
                                                value={itemForm.description}
                                                onChange={(e) => setItemForm({ ...itemForm, description: e.target.value })}
                                                placeholder="General Ward Bed Charges (2 days)"
                                            />
                                        </div>

                                        <div className="space-y-1">
                                            <Label htmlFor="item-qty">Qty *</Label>
                                            <Input
                                                id="item-qty"
                                                type="number"
                                                min={1}
                                                required
                                                value={itemForm.quantity}
                                                onChange={(e) => setItemForm({ ...itemForm, quantity: e.target.value })}
                                            />
                                        </div>

                                        <div className="space-y-1">
                                            <Label htmlFor="item-price">Unit Rate (₹) *</Label>
                                            <Input
                                                id="item-price"
                                                type="number"
                                                min="0.01"
                                                step="0.01"
                                                required
                                                value={itemForm.unitPriceRupees}
                                                onChange={(e) =>
                                                    setItemForm({ ...itemForm, unitPriceRupees: e.target.value })
                                                }
                                                placeholder="1500.00"
                                            />
                                        </div>

                                        <div className="sm:col-span-2 lg:col-span-5">
                                            <Button type="submit" size="sm" disabled={addingItem}>
                                                {addingItem ? "Adding Charge..." : "Add Charge Line"}
                                            </Button>
                                        </div>
                                    </form>
                                )}

                                <div className="overflow-x-auto">
                                    <Table>
                                        <TableHeader>
                                            <TableRow>
                                                <TableHead>Category</TableHead>
                                                <TableHead>Description</TableHead>
                                                <TableHead className="text-right">Qty</TableHead>
                                                <TableHead className="text-right">Unit Rate</TableHead>
                                                <TableHead className="text-right">Line Total</TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {activeBill.items.length === 0 ? (
                                                <TableRow>
                                                    <TableCell colSpan={5} className="text-center text-slate-500">
                                                        No items added to this bill yet.
                                                    </TableCell>
                                                </TableRow>
                                            ) : (
                                                activeBill.items.map((item) => (
                                                    <TableRow key={item.id}>
                                                        <TableCell>
                                                            <Badge variant="outline">{item.category}</Badge>
                                                        </TableCell>
                                                        <TableCell>{item.description}</TableCell>
                                                        <TableCell className="text-right">{item.quantity}</TableCell>
                                                        <TableCell className="text-right">
                                                            {formatPaise(item.unitPricePaise)}
                                                        </TableCell>
                                                        <TableCell className="text-right font-medium">
                                                            {formatPaise(item.lineTotalPaise)}
                                                        </TableCell>
                                                    </TableRow>
                                                ))
                                            )}
                                        </TableBody>
                                    </Table>
                                </div>

                                {/* Server-Computed Summary */}
                                <div className="ml-auto max-w-xs space-y-1.5 rounded-md border bg-slate-50 p-4 text-sm">
                                    <div className="flex justify-between">
                                        <span className="text-slate-600">Subtotal</span>
                                        <span>{formatPaise(activeBill.subtotalPaise)}</span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span className="text-slate-600">Discount</span>
                                        <span>-{formatPaise(activeBill.discountPaise)}</span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span className="text-slate-600">Tax</span>
                                        <span>{formatPaise(activeBill.taxPaise)}</span>
                                    </div>
                                    <div className="flex justify-between border-t pt-1.5 font-semibold text-slate-900">
                                        <span>Grand Total</span>
                                        <span>{formatPaise(activeBill.totalPaise)}</span>
                                    </div>
                                    <div className="flex justify-between text-emerald-700">
                                        <span>Paid</span>
                                        <span>{formatPaise(activeBill.paidPaise)}</span>
                                    </div>
                                    <div className="flex justify-between font-semibold text-rose-700">
                                        <span>Balance Due</span>
                                        <span>{formatPaise(activeBill.balancePaise)}</span>
                                    </div>
                                </div>
                            </>
                        )}
                    </CardContent>
                </Card>
            </div>
        </div>
    );
}
