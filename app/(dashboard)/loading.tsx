import { Card, CardContent, CardHeader } from "@/components/ui/card";

export default function DashboardLoading() {
    return (
        <div className="space-y-6" aria-busy="true" aria-label="Loading hospital workspace">
            <div className="space-y-2">
                <div className="h-7 w-64 animate-pulse rounded bg-slate-200" />
                <div className="h-4 w-96 max-w-full animate-pulse rounded bg-slate-200" />
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                {Array.from({ length: 4 }).map((_, idx) => (
                    <Card key={idx}>
                        <CardHeader className="pb-2">
                            <div className="h-4 w-24 animate-pulse rounded bg-slate-200" />
                            <div className="mt-2 h-7 w-16 animate-pulse rounded bg-slate-200" />
                        </CardHeader>
                    </Card>
                ))}
            </div>

            <Card>
                <CardHeader>
                    <div className="h-5 w-48 animate-pulse rounded bg-slate-200" />
                    <div className="mt-1 h-4 w-72 max-w-full animate-pulse rounded bg-slate-200" />
                </CardHeader>
                <CardContent className="space-y-3">
                    {Array.from({ length: 5 }).map((_, idx) => (
                        <div key={idx} className="h-10 w-full animate-pulse rounded bg-slate-100" />
                    ))}
                </CardContent>
            </Card>
        </div>
    );
}
