"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function DashboardError({
    error,
    reset,
}: {
    error: Error & { digest?: string };
    reset: () => void;
}) {
    useEffect(() => {
        console.error("Dashboard route error:", error);
    }, [error]);

    return (
        <div className="mx-auto max-w-lg py-12">
            <Card>
                <CardHeader>
                    <CardTitle>Something went wrong</CardTitle>
                    <CardDescription>
                        We could not complete this view due to a temporary error. Please try again.
                    </CardDescription>
                </CardHeader>
                <CardContent className="flex gap-3">
                    <Button type="button" onClick={() => reset()}>
                        Try again
                    </Button>
                </CardContent>
            </Card>
        </div>
    );
}
