import Link from "next/link";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function NotFoundPage() {
    return (
        <main className="flex min-h-screen items-center justify-center bg-slate-50 p-4">
            <Card className="w-full max-w-md">
                <CardHeader>
                    <CardTitle>Record or Page Not Found</CardTitle>
                    <CardDescription>
                        The page or patient/hospital record you requested does not exist or is no longer
                        available.
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    <Link
                        href="/"
                        className="inline-flex h-10 items-center justify-center rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800"
                    >
                        Return to Dashboard
                    </Link>
                </CardContent>
            </Card>
        </main>
    );
}