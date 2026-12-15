import bcrypt from "bcryptjs";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import type { UserRole } from "@prisma/client";

export const SESSION_COOKIE_NAME = "hims_session";

export interface SessionPayload {
    userId: string;
    email: string;
    name: string;
    role: UserRole;
}

function getAuthSecret(): Uint8Array {
    const secret = process.env.AUTH_SECRET;
    if (!secret || secret.length < 16) {
        throw new Error("AUTH_SECRET must be set and at least 16 characters long");
    }
    return new TextEncoder().encode(secret);
}

export async function hashPassword(plainPassword: string): Promise<string> {
    return bcrypt.hash(plainPassword, 12);
}

export async function verifyPassword(
    plainPassword: string,
    passwordHash: string
): Promise<boolean> {
    return bcrypt.compare(plainPassword, passwordHash);
}

export async function createSessionToken(payload: SessionPayload): Promise<string> {
    return new SignJWT({
        email: payload.email,
        name: payload.name,
        role: payload.role,
    })
        .setProtectedHeader({ alg: "HS256" })
        .setSubject(payload.userId)
        .setIssuedAt()
        .setExpirationTime("7d")
        .sign(getAuthSecret());
}

export async function verifySessionToken(token: string): Promise<SessionPayload | null> {
    try {
        const { payload } = await jwtVerify(token, getAuthSecret());
        if (
            !payload.sub ||
            typeof payload.email !== "string" ||
            typeof payload.name !== "string" ||
            typeof payload.role !== "string"
        ) {
            return null;
        }
        return {
            userId: payload.sub,
            email: payload.email,
            name: payload.name,
            role: payload.role as UserRole,
        };
    } catch {
        return null;
    }
}

export async function getSession(): Promise<SessionPayload | null> {
    const cookieStore = await cookies();
    const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    if (!token) return null;
    return verifySessionToken(token);
}

export function getSessionCookieOptions(maxAgeSeconds = 60 * 60 * 24 * 7) {
    return {
        httpOnly: true,
        sameSite: "lax" as const,
        path: "/",
        secure: process.env.NODE_ENV === "production",
        maxAge: maxAgeSeconds,
    };
}
