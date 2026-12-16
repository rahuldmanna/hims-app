import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { handleApiError, parseJsonBody } from "@/lib/api-error";
import { loginSchema } from "@/lib/validators/auth";
import {
    createSessionToken,
    getSessionCookieOptions,
    SESSION_COOKIE_NAME,
    verifyPassword,
} from "@/lib/auth";

export async function POST(req: Request) {
    try {
        const bodyResult = await parseJsonBody(req);
        if (!bodyResult.ok) return bodyResult.response;
        const parsed = loginSchema.safeParse(bodyResult.data);

        if (!parsed.success) {
            return NextResponse.json(
                { error: "Invalid login payload", issues: parsed.error.flatten() },
                { status: 400 }
            );
        }

        const normalizedEmail = parsed.data.email.toLowerCase();
        const user = await prisma.user.findUnique({
            where: { email: normalizedEmail },
            select: {
                id: true,
                name: true,
                email: true,
                passwordHash: true,
                role: true,
                active: true,
            },
        });

        if (!user || !user.active) {
            return NextResponse.json({ error: "Invalid email or password" }, { status: 401 });
        }

        const isValid = await verifyPassword(parsed.data.password, user.passwordHash);
        if (!isValid) {
            return NextResponse.json({ error: "Invalid email or password" }, { status: 401 });
        }

        const token = await createSessionToken({
            userId: user.id,
            email: user.email,
            name: user.name,
            role: user.role,
        });

        const response = NextResponse.json({
            user: {
                id: user.id,
                name: user.name,
                email: user.email,
                role: user.role,
            },
        });

        response.cookies.set(SESSION_COOKIE_NAME, token, getSessionCookieOptions());
        return response;
    } catch (err) {
        return handleApiError(err, "Authentication failed", "POST /api/auth/login");
    }
}
