import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-error";
import { getSessionCookieOptions, SESSION_COOKIE_NAME } from "@/lib/auth";

export async function POST() {
    try {
        const response = NextResponse.json({ ok: true });
        response.cookies.set(SESSION_COOKIE_NAME, "", getSessionCookieOptions(0));
        return response;
    } catch (err) {
        return handleApiError(err, "Failed to log out", "POST /api/auth/logout");
    }
}
