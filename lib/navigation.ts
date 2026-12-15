import type { UserRole } from "@prisma/client";

export interface NavItem {
    label: string;
    href: string;
    roles: UserRole[];
}

export const NAV_ITEMS: NavItem[] = [
    {
        label: "Dashboard",
        href: "/",
        roles: ["ADMIN", "RECEPTION", "DOCTOR", "BILLING"],
    },
    {
        label: "Patients",
        href: "/patients",
        roles: ["ADMIN", "RECEPTION", "DOCTOR", "BILLING"],
    },
    {
        label: "Doctors",
        href: "/doctors",
        roles: ["ADMIN", "RECEPTION", "DOCTOR"],
    },
    {
        label: "Appointments & OPD",
        href: "/appointments",
        roles: ["ADMIN", "RECEPTION", "DOCTOR"],
    },
    {
        label: "Wards & Beds",
        href: "/beds",
        roles: ["ADMIN", "RECEPTION", "DOCTOR"],
    },
    {
        label: "IPD Admissions",
        href: "/admissions",
        roles: ["ADMIN", "RECEPTION", "DOCTOR"],
    },
    {
        label: "Billing & Payments",
        href: "/billing",
        roles: ["ADMIN", "RECEPTION", "BILLING"],
    },
    {
        label: "Discharge",
        href: "/discharge",
        roles: ["ADMIN", "RECEPTION", "DOCTOR", "BILLING"],
    },
];

export function getNavItemsForRole(role: UserRole): NavItem[] {
    return NAV_ITEMS.filter((item) => item.roles.includes(role));
}
