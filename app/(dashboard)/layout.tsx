import { Suspense } from "react";
import { redirect } from "next/navigation";
import { getSession } from "@/lib/auth";
import { AppShell } from "@/components/app-shell";

async function AuthenticatedShell({ children }: { children: React.ReactNode }) {
    const session = await getSession();
    if (!session) {
        redirect("/login");
    }

    return <AppShell session={session}>{children}</AppShell>;
}

export default function DashboardLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    return (
        <Suspense
            fallback={
                <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm text-slate-600">
                    Loading workspace...
                </div>
            }
        >
            <AuthenticatedShell>{children}</AuthenticatedShell>
        </Suspense>
    );
}