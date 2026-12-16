import { NextResponse } from "next/server";
import { Prisma } from "@prisma/client";

export async function parseJsonBody(req: Request): Promise<
    | { ok: true; data: unknown }
    | { ok: false; response: NextResponse }
> {
    try {
        const data = await req.json();
        return { ok: true, data };
    } catch {
        return {
            ok: false,
            response: NextResponse.json(
                { error: "Invalid JSON request body" },
                { status: 400 }
            ),
        };
    }
}

export function handleApiError(
    err: unknown,
    fallbackMessage: string,
    contextLabel?: string
): NextResponse {
    if (err instanceof Prisma.PrismaClientKnownRequestError) {
        if (err.code === "P2002") {
            return NextResponse.json(
                { error: "A record with this unique value already exists" },
                { status: 409 }
            );
        }
        if (err.code === "P2025") {
            return NextResponse.json(
                { error: "Requested record was not found" },
                { status: 404 }
            );
        }
        if (err.code === "P2003") {
            return NextResponse.json(
                { error: "Operation conflicts with related records" },
                { status: 409 }
            );
        }
    }

    if (err instanceof Prisma.PrismaClientValidationError) {
        return NextResponse.json(
            { error: "Invalid data fields provided" },
            { status: 400 }
        );
    }

    if (contextLabel) {
        console.error(`${contextLabel} error:`, err);
    } else {
        console.error("API error:", err);
    }

    return NextResponse.json({ error: fallbackMessage }, { status: 500 });
}
