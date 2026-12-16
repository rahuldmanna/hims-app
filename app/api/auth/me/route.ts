import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-error";
import { getSession } from "@/lib/auth";

export async function GET() {
    try {
        const session = await getSession();
        if (!session) {
            return NextResponse.json({ user: null }, { status: 401 });
        }
        return NextResponse.json({ user: session });
    } catch (err) {
        return handleApiError(err, "Failed to verify session", "GET /api/auth/me");
    }
}
