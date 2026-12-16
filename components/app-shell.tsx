"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LogOut, Menu, X, Activity } from "lucide-react";
import type { SessionPayload } from "@/lib/auth";
import { getNavItemsForRole } from "@/lib/navigation";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

interface AppShellProps {
    session: SessionPayload;
    children: React.ReactNode;
}

export function AppShell({ session, children }: AppShellProps) {
    const pathname = usePathname();
    const router = useRouter();
    const [mobileOpen, setMobileOpen] = useState(false);
    const [loggingOut, setLoggingOut] = useState(false);

    const navItems = getNavItemsForRole(session.role);

    async function handleLogout() {
        setLoggingOut(true);
        try {
            await fetch("/api/auth/logout", { method: "POST" });
            router.push("/login");
            router.refresh();
        } finally {
            setLoggingOut(false);
        }
    }

    return (
        <div className="flex min-h-screen bg-slate-50">
            {/* Desktop Sidebar */}
            <aside className="hidden w-64 flex-col border-r bg-white md:flex">
                <div className="flex h-16 items-center gap-2 border-b px-6">
                    <Activity className="h-5 w-5 text-sky-600" />
                    <span className="text-lg font-semibold tracking-tight text-slate-900">
                        MedCore HIMS
                    </span>
                </div>

                <nav className="flex-1 space-y-1 p-4" aria-label="Primary Navigation">
                    {navItems.map((item) => {
                        const isActive =
                            item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
                        return (
                            <Link
                                key={item.href}
                                href={item.href}
                                className={cn(
                                    "block rounded-md px-3 py-2 text-sm font-medium transition-colors",
                                    isActive
                                        ? "bg-sky-50 text-sky-700"
                                        : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                                )}
                            >
                                {item.label}
                            </Link>
                        );
                    })}
                </nav>

                <div className="border-t p-4">
                    <div className="mb-3 flex items-center justify-between gap-2">
                        <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-slate-900">{session.name}</p>
                            <p className="truncate text-xs text-slate-500">{session.email}</p>
                        </div>
                        <Badge variant="secondary">{session.role}</Badge>
                    </div>
                    <Button
                        variant="outline"
                        size="sm"
                        className="w-full justify-start gap-2"
                        onClick={handleLogout}
                        disabled={loggingOut}
                    >
                        <LogOut className="h-4 w-4" />
                        {loggingOut ? "Signing out..." : "Sign out"}
                    </Button>
                </div>
            </aside>

            {/* Mobile Drawer Overlay */}
            {mobileOpen && (
                <div className="fixed inset-0 z-40 flex md:hidden">
                    <div
                        className="fixed inset-0 bg-slate-900/40"
                        onClick={() => setMobileOpen(false)}
                    />
                    <aside className="relative z-50 flex w-64 flex-col bg-white shadow-xl">
                        <div className="flex h-16 items-center justify-between border-b px-4">
                            <div className="flex items-center gap-2">
                                <Activity className="h-5 w-5 text-sky-600" />
                                <span className="font-semibold text-slate-900">MedCore HIMS</span>
                            </div>
                            <Button
                                variant="ghost"
                                size="icon"
                                aria-label="Close navigation menu"
                                onClick={() => setMobileOpen(false)}
                            >
                                <X className="h-5 w-5" />
                            </Button>
                        </div>

                        <nav className="flex-1 space-y-1 p-4" aria-label="Mobile Navigation">
                            {navItems.map((item) => {
                                const isActive =
                                    item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
                                return (
                                    <Link
                                        key={item.href}
                                        href={item.href}
                                        onClick={() => setMobileOpen(false)}
                                        className={cn(
                                            "block rounded-md px-3 py-2 text-sm font-medium",
                                            isActive
                                                ? "bg-sky-50 text-sky-700"
                                                : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                                        )}
                                    >
                                        {item.label}
                                    </Link>
                                );
                            })}
                        </nav>

                        <div className="border-t p-4">
                            <div className="mb-3 flex items-center justify-between gap-2">
                                <span className="truncate text-sm font-medium">{session.name}</span>
                                <Badge variant="secondary">{session.role}</Badge>
                            </div>
                            <Button
                                variant="outline"
                                size="sm"
                                className="w-full justify-start gap-2"
                                onClick={handleLogout}
                                disabled={loggingOut}
                            >
                                <LogOut className="h-4 w-4" />
                                {loggingOut ? "Signing out..." : "Sign out"}
                            </Button>
                        </div>
                    </aside>
                </div>
            )}

            {/* Main Content Column */}
            <div className="flex min-w-0 flex-1 flex-col">
                <header className="flex h-16 items-center justify-between gap-2 border-b bg-white px-4 md:px-8">
                    <div className="flex min-w-0 items-center gap-3">
                        <Button
                            variant="ghost"
                            size="icon"
                            className="md:hidden"
                            aria-label="Open navigation menu"
                            onClick={() => setMobileOpen(true)}
                        >
                            <Menu className="h-5 w-5" />
                        </Button>
                        <span className="truncate text-sm font-medium text-slate-600">
                            Hospital Information Management System
                        </span>
                    </div>

                    <div className="flex shrink-0 items-center gap-3">
                        <span className="hidden text-sm text-slate-600 sm:inline">{session.name}</span>
                        <Badge variant="outline">{session.role}</Badge>
                    </div>
                </header>

                <main className="min-w-0 flex-1 p-4 md:p-8">{children}</main>
            </div>
        </div>
    );
}
