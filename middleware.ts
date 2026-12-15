import { NextResponse, type NextRequest } from "next/server";
import { jwtVerify } from "jose";
import { SESSION_COOKIE_NAME } from "@/lib/auth";

const PUBLIC_PATHS = ["/login", "/api/auth/login", "/api/auth/logout"];

function getSecretKey(): Uint8Array | null {
    const secret = process.env.AUTH_SECRET;
    if (!secret || secret.length < 16) return null;
    return new TextEncoder().encode(secret);
}

export async function middleware(req: NextRequest) {
    const { pathname } = req.nextUrl;

    if (
        pathname.startsWith("/_next") ||
        pathname.startsWith("/favicon") ||
        PUBLIC_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`))
    ) {
        return NextResponse.next();
    }

    const token = req.cookies.get(SESSION_COOKIE_NAME)?.value;
    const secretKey = getSecretKey();

    if (!token || !secretKey) {
        if (pathname.startsWith("/api/")) {
            return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
        }
        const loginUrl = new URL("/login", req.url);
        loginUrl.searchParams.set("next", pathname);
        return NextResponse.redirect(loginUrl);
    }

    try {
        await jwtVerify(token, secretKey);
        return NextResponse.next();
    } catch {
        if (pathname.startsWith("/api/")) {
            return NextResponse.json({ error: "Invalid or expired session" }, { status: 401 });
        }
        const loginUrl = new URL("/login", req.url);
        loginUrl.searchParams.set("next", pathname);
        return NextResponse.redirect(loginUrl);
    }
}

export const config = {
    matcher: ["/((?!_next/static|_next/image|.*\\..*).*)"],
};
