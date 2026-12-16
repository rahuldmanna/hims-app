import Link from "next/link";
import { Button, buttonVariants } from "@/components/ui/button";

export interface EmptyStateProps {
    message: string;
    description?: string;
    actionLabel?: string;
    onAction?: () => void;
    actionHref?: string;
    className?: string;
}

export function focusElementById(id: string) {
    const el = document.getElementById(id);
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "center" });
    el.focus();
}

export function EmptyState({
    message,
    description,
    actionLabel,
    onAction,
    actionHref,
    className = "py-8",
}: EmptyStateProps) {
    return (
        <div className={`flex flex-col items-center justify-center gap-2 text-center ${className}`}>
            <p className="text-sm font-medium text-slate-700">{message}</p>
            {description && <p className="max-w-md text-xs text-slate-500">{description}</p>}
            {actionLabel && onAction && (
                <Button type="button" variant="outline" size="sm" onClick={onAction} className="mt-1">
                    {actionLabel}
                </Button>
            )}
            {actionLabel && actionHref && !onAction && (
                <Link
                    href={actionHref}
                    className={`${buttonVariants({ variant: "outline", size: "sm" })} mt-1`}
                >
                    {actionLabel}
                </Link>
            )}
        </div>
    );
}
