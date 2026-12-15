import { NextResponse } from "next/server";
import type { UserRole } from "@prisma/client";
import { getSession, type SessionPayload } from "@/lib/auth";

export type RoleGuardResult =
    | { ok: true; session: SessionPayload }
    | { ok: false; response: NextResponse };

/**
 * Use inside Route Handlers:
 * const guard = await requireRouteRole(["ADMIN", "RECEPTION"]);
 * if (!guard.ok) return guard.response;
 */
export async function requireRouteRole(
    allowedRoles: UserRole[]
): Promise<RoleGuardResult> {
    const session = await getSession();

    if (!session) {
        return {
            ok: false,
            response: NextResponse.json({ error: "Unauthorized" }, { status: 401 }),
        };
    }

    if (!allowedRoles.includes(session.role)) {
        return {
            ok: false,
            response: NextResponse.json(
                { error: "Forbidden: insufficient role permissions" },
                { status: 403 }
            ),
        };
    }

    return { ok: true, session };
}

/**
 * Use inside Server Components or Server Actions:
 * const session = await requireSessionRole(["ADMIN", "BILLING"]);
 */
export async function requireSessionRole(
    allowedRoles?: UserRole[]
): Promise<SessionPayload> {
    const session = await getSession();

    if (!session) {
        throw new Error("UNAUTHORIZED");
    }

    if (allowedRoles && !allowedRoles.includes(session.role)) {
        throw new Error("FORBIDDEN");
    }

    return session;
}
