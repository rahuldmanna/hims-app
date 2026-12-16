"use client";

import { useState, type FormEvent } from "react";
import type {
    Admission,
    Bill,
    BillCategory,
    BillItem,
    Patient,
    Payment,
    PaymentMode,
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
import { EmptyState, focusElementById } from "@/components/empty-state";
import {
    addBillItemSchema,
    createBillSchema,
    recordPaymentSchema,
} from "@/lib/validators/billing";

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

    const [paymentForm, setPaymentForm] = useState({
        amountRupees: "",
        mode: "UPI" as PaymentMode,
        reference: "",
    });
    const [recordingPayment, setRecordingPayment] = useState(false);

    const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(
        null
    );

    const canWrite = role === "ADMIN" || role === "RECEPTION" || role === "BILLING";
    const activeBill = bills.find((b) => b.id === selectedBillId) ?? bills[0] ?? null;

    const patientAdmissions = admissions.filter((a) => a.patientId === newBillPatientId);

    async function handleCreateBill(e: FormEvent<HTMLFormElement>) {
        e.preventDefault();
        setFeedback(null);

        const discountText = newBillDiscountRupees.trim();
        const discountNum = discountText ? Number(discountText) : 0;
        if (Number.isNaN(discountNum) || discountNum < 0) {
            setFeedback({ type: "error", text: "Discount must be a valid non-negative amount" });
            return;
        }

        const parsed = createBillSchema.safeParse({
            patientId: newBillPatientId,
            admissionId: newBillAdmissionId,
            discountPaise: Math.round(discountNum * 100),
        });

        if (!parsed.success) {
            setFeedback({
                type: "error",
                text: parsed.error.issues[0]?.message ?? "Please check the bill details",
            });
            return;
        }

        setCreatingBill(true);

        try {
            const res = await fetch("/api/bills", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(parsed.data),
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

        const quantityText = itemForm.quantity.trim();
        const unitPriceText = itemForm.unitPriceRupees.trim();
        const quantityNum = quantityText ? Number(quantityText) : NaN;
        const unitPriceNum = unitPriceText ? Number(unitPriceText) : NaN;

        if (!Number.isInteger(quantityNum) || quantityNum < 1) {
            setFeedback({ type: "error", text: "Quantity must be a whole number of at least 1" });
            return;
        }
        if (Number.isNaN(unitPriceNum) || unitPriceNum <= 0) {
            setFeedback({ type: "error", text: "Unit rate must be greater than ₹0" });
            return;
        }

        const parsed = addBillItemSchema.safeParse({
            category: itemForm.category,
            description: itemForm.description,
            quantity: quantityNum,
            unitPricePaise: Math.round(unitPriceNum * 100),
        });

        if (!parsed.success) {
            setFeedback({
                type: "error",
                text: parsed.error.issues[0]?.message ?? "Please check the charge item details",
            });
            return;
        }

        setAddingItem(true);

        try {
            const res = await fetch(`/api/bills/${activeBill.id}/items`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(parsed.data),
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

    async function handleRecordPayment(e: FormEvent<HTMLFormElement>) {
        e.preventDefault();
        if (!activeBill) return;
        setFeedback(null);

        const amountText = paymentForm.amountRupees.trim();
        const amountNum = amountText ? Number(amountText) : NaN;
        if (Number.isNaN(amountNum) || amountNum <= 0) {
            setFeedback({ type: "error", text: "Payment amount must be greater than ₹0" });
            return;
        }

        const amountPaise = Math.round(amountNum * 100);
        if (amountPaise > activeBill.balancePaise) {
            setFeedback({
                type: "error",
                text: "Payment amount cannot exceed the remaining balance due",
            });
            return;
        }

        const parsed = recordPaymentSchema.safeParse({
            amountPaise,
            mode: paymentForm.mode,
            reference: paymentForm.reference,
        });

        if (!parsed.success) {
            setFeedback({
                type: "error",
                text: parsed.error.issues[0]?.message ?? "Please check the payment details",
            });
            return;
        }

        setRecordingPayment(true);

        try {
            const res = await fetch(`/api/bills/${activeBill.id}/payments`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(parsed.data),
            });

            const data = await res.json();
            if (!res.ok) {
                setFeedback({ type: "error", text: data.error ?? "Failed to record payment" });
                setRecordingPayment(false);
                return;
            }

            setBills((prev) => prev.map((b) => (b.id === activeBill.id ? data.bill : b)));
            setPaymentForm({ amountRupees: "", mode: "UPI", reference: "" });
            setFeedback({
                type: "success",
                text: `Recorded payment on ${data.bill.billNumber} (Status: ${data.bill.paymentStatus})`,
            });
        } catch {
            setFeedback({ type: "error", text: "Network error while recording payment" });
        } finally {
            setRecordingPayment(false);
        }
    }

    function fillRemainingBalance() {
        if (!activeBill || activeBill.balancePaise <= 0) return;
        setPaymentForm((prev) => ({
            ...prev,
            amountRupees: (activeBill.balancePaise / 100).toFixed(2),
        }));
    }

    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
                    Billing & Payments
                </h1>
                <p className="text-sm text-slate-600">
                    Create itemized bills, record full or partial payments, and track live balance due in
                    paise.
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

            {canWrite && (
                <Card>
                    <CardHeader>
                        <CardTitle>Create New Bill</CardTitle>
                        <CardDescription>
                            Link a bill to a patient and optionally attach an IPD admission.
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        <form noValidate onSubmit={handleCreateBill} className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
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

            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
                {/* Bills List */}
                <Card className="lg:col-span-1">
                    <CardHeader>
                        <CardTitle>Bills ({bills.length})</CardTitle>
                        <CardDescription>Select a bill to manage items and payments.</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-2">
                        {bills.length === 0 ? (
                            patients.length === 0 ? (
                                <EmptyState
                                    message="No bills created yet."
                                    description="Register a patient first before generating an itemized bill."
                                    actionLabel="Go to Patients"
                                    actionHref="/patients"
                                    className="py-4"
                                />
                            ) : (
                                <EmptyState
                                    message="No bills created yet."
                                    description={
                                        canWrite
                                            ? "Use the Create New Bill form above to open a ledger for a patient."
                                            : "Patient invoices created by billing or reception staff will appear here."
                                    }
                                    actionLabel={canWrite ? "Create first bill" : undefined}
                                    onAction={
                                        canWrite ? () => focusElementById("bill-patient") : undefined
                                    }
                                    className="py-4"
                                />
                            )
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

                {/* Active Bill Items, Totals & Payments */}
                <Card className="lg:col-span-2">
                    <CardHeader>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <CardTitle>
                                {activeBill ? `${activeBill.billNumber} — Ledger & Payments` : "Bill Details"}
                            </CardTitle>
                            {activeBill && <Badge variant="outline">{activeBill.paymentStatus}</Badge>}
                        </div>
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
                            <p className="text-sm text-slate-500">Create or select a bill to begin.</p>
                        ) : (
                            <>
                                {canWrite && (
                                    <form
                                        noValidate
                                        onSubmit={handleAddItem}
                                        className="grid grid-cols-1 gap-3 rounded-lg border bg-slate-50 p-4 sm:grid-cols-2 lg:grid-cols-5"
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
                                                    <TableCell colSpan={5}>
                                                        <EmptyState
                                                            message="No charge items added to this bill yet."
                                                            description={
                                                                canWrite
                                                                    ? "Add consultation, room/bed, lab, or pharmacy charges using the form above."
                                                                    : "Bill line items will appear here once added."
                                                            }
                                                            actionLabel={canWrite ? "Add first charge" : undefined}
                                                            onAction={
                                                                canWrite
                                                                    ? () => focusElementById("item-desc")
                                                                    : undefined
                                                            }
                                                            className="py-4"
                                                        />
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

                                {/* Record Payment Form */}
                                {canWrite && activeBill.balancePaise > 0 && (
                                    <form
                                        noValidate
                                        onSubmit={handleRecordPayment}
                                        className="grid grid-cols-1 gap-3 rounded-lg border border-emerald-200 bg-emerald-50/40 p-4 sm:grid-cols-2 lg:grid-cols-4"
                                    >
                                        <div className="space-y-1">
                                            <div className="flex items-center justify-between">
                                                <Label htmlFor="pay-amount">Amount (₹) *</Label>
                                                <button
                                                    type="button"
                                                    onClick={fillRemainingBalance}
                                                    className="text-xs font-medium text-sky-700 underline"
                                                >
                                                    Full balance
                                                </button>
                                            </div>
                                            <Input
                                                id="pay-amount"
                                                type="number"
                                                min="0.01"
                                                step="0.01"
                                                required
                                                value={paymentForm.amountRupees}
                                                onChange={(e) =>
                                                    setPaymentForm({ ...paymentForm, amountRupees: e.target.value })
                                                }
                                                placeholder={(activeBill.balancePaise / 100).toFixed(2)}
                                            />
                                        </div>

                                        <div className="space-y-1">
                                            <Label htmlFor="pay-mode">Payment Mode *</Label>
                                            <select
                                                id="pay-mode"
                                                value={paymentForm.mode}
                                                onChange={(e) =>
                                                    setPaymentForm({ ...paymentForm, mode: e.target.value as PaymentMode })
                                                }
                                                className="flex h-10 w-full rounded-md border border-slate-300 bg-white px-2.5 py-2 text-sm"
                                            >
                                                <option value="UPI">UPI</option>
                                                <option value="CASH">Cash</option>
                                                <option value="CARD">Card</option>
                                                <option value="BANK_TRANSFER">Bank Transfer</option>
                                            </select>
                                        </div>

                                        <div className="space-y-1">
                                            <Label htmlFor="pay-ref">Reference / Txn ID</Label>
                                            <Input
                                                id="pay-ref"
                                                value={paymentForm.reference}
                                                onChange={(e) =>
                                                    setPaymentForm({ ...paymentForm, reference: e.target.value })
                                                }
                                                placeholder="UPI-99887766"
                                            />
                                        </div>

                                        <div className="flex items-end">
                                            <Button type="submit" className="w-full" disabled={recordingPayment}>
                                                {recordingPayment ? "Recording..." : "Record Payment"}
                                            </Button>
                                        </div>
                                    </form>
                                )}

                                {/* Recorded Payments History */}
                                <div className="space-y-2">
                                    <h3 className="text-sm font-semibold text-slate-900">
                                        Recorded Payments ({activeBill.payments.length})
                                    </h3>
                                    <div className="overflow-x-auto">
                                        <Table>
                                            <TableHeader>
                                                <TableRow>
                                                    <TableHead>Paid At</TableHead>
                                                    <TableHead>Mode</TableHead>
                                                    <TableHead>Reference</TableHead>
                                                    <TableHead className="text-right">Amount</TableHead>
                                                </TableRow>
                                            </TableHeader>
                                            <TableBody>
                                                {activeBill.payments.length === 0 ? (
                                                    <TableRow>
                                                        <TableCell colSpan={4}>
                                                            <EmptyState
                                                                message="No payments recorded on this bill yet."
                                                                description={
                                                                    activeBill.balancePaise > 0 && canWrite
                                                                        ? "Record a partial or full payment using the payment form above."
                                                                        : "Add bill charges first, then record payments as they are collected."
                                                                }
                                                                actionLabel={
                                                                    activeBill.balancePaise > 0 && canWrite
                                                                        ? "Record payment"
                                                                        : undefined
                                                                }
                                                                onAction={
                                                                    activeBill.balancePaise > 0 && canWrite
                                                                        ? () => focusElementById("pay-amount")
                                                                        : undefined
                                                                }
                                                                className="py-4"
                                                            />
                                                        </TableCell>
                                                    </TableRow>
                                                ) : (
                                                    activeBill.payments.map((pay) => (
                                                        <TableRow key={pay.id}>
                                                            <TableCell className="whitespace-nowrap">
                                                                {new Date(pay.paidAt).toLocaleString()}
                                                            </TableCell>
                                                            <TableCell>
                                                                <Badge variant="secondary">{pay.mode}</Badge>
                                                            </TableCell>
                                                            <TableCell>{pay.reference || "—"}</TableCell>
                                                            <TableCell className="text-right font-medium text-emerald-700">
                                                                {formatPaise(pay.amountPaise)}
                                                            </TableCell>
                                                        </TableRow>
                                                    ))
                                                )}
                                            </TableBody>
                                        </Table>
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
