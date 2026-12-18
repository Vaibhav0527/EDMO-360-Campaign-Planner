"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ClipboardList,
  Layers,
  LayoutGrid,
  Menu,
  UserCheck,
  X,
} from "lucide-react";
import type { UserRole } from "@prisma/client";
import { SignOutButton } from "@/components/auth/SignOutButton";

interface AppShellProps {
  user: {
    name: string;
    email: string;
    role: UserRole;
    title: string;
  };
  children: React.ReactNode;
}

export function AppShell({ user, children }: AppShellProps) {
  const pathname = usePathname();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  useEffect(() => {
    const onRestore = (event: PageTransitionEvent) => {
      if (event.persisted) window.location.reload();
    };
    window.addEventListener("pageshow", onRestore);
    return () => window.removeEventListener("pageshow", onRestore);
  }, []);

  const navItems =
    user.role === "MARKETING"
      ? [
          { href: "/", label: "Campaign Overview", icon: LayoutGrid },
          { href: "/planner", label: "Campaign Planner", icon: Layers },
          { href: "/activity", label: "Activity Log", icon: ClipboardList },
          { href: "/profile", label: "Profile & Session", icon: UserCheck },
        ]
      : [{ href: "/profile", label: "Profile & Session", icon: UserCheck }];

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname.startsWith(href);

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-[#142B26] px-3 py-4 text-white">
      <div className="space-y-6">
        <div className="flex items-center justify-between px-2">
          <Link
            href={user.role === "MARKETING" ? "/" : "/profile"}
            className="flex items-center gap-2.5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
            <div className="flex h-7 w-7 items-center justify-center rounded-md bg-[#176B50] text-[11px] font-semibold tracking-wider text-white">
              CU
            </div>
            <div className="leading-tight">
              <p className="text-[11px] font-medium uppercase tracking-wider text-[#9BB3AC]">
                Connected Univ.
              </p>
              <p className="text-sm font-semibold text-white">EDMO 360</p>
            </div>
          </Link>
          <button
            type="button"
            aria-label="Close navigation"
            onClick={() => setMobileMenuOpen(false)}
            className="rounded-md p-1 text-[#9BB3AC] hover:bg-white/10 hover:text-white lg:hidden"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav aria-label="Primary navigation" className="space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setMobileMenuOpen(false)}
                aria-current={active ? "page" : undefined}
                className={`flex items-center gap-2.5 rounded-md px-2.5 py-2 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${
                  active
                    ? "bg-[#176B50] text-white"
                    : "text-[#C8D5D0] hover:bg-white/10 hover:text-white"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="space-y-2 border-t border-white/10 pt-3">
        <div className="px-2">
          <p className="truncate text-xs font-medium text-white">{user.name}</p>
          <p className="truncate text-[11px] text-[#9BB3AC]">{user.email}</p>
          <span className="mt-1.5 inline-flex items-center rounded border border-white/15 bg-white/5 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wider text-[#C8D5D0]">
            {user.role}
          </span>
        </div>
        <SignOutButton variant="sidebar" />
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#F7F8FA] text-[#17221E]">
      <aside className="hidden w-60 shrink-0 border-r border-[#E0E5E2] lg:block">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {mobileMenuOpen ? (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/30"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative z-50 w-64">{sidebarContent}</div>
        </div>
      ) : null}

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-13 items-center justify-between gap-2 border-b border-[#E0E5E2] bg-white px-4 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              aria-label="Open navigation"
              onClick={() => setMobileMenuOpen(true)}
              className="shrink-0 rounded-md border border-[#E0E5E2] p-1.5 text-[#17221E] hover:bg-[#F7F8FA] lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            <span className="truncate text-xs font-medium text-[#68736E]">
              Connected University · Enrollment Marketing Workspace
            </span>
          </div>

          <Link
            href="/profile"
            className="inline-flex shrink-0 items-center gap-2 whitespace-nowrap rounded-md border border-[#E0E5E2] bg-[#F7F8FA] px-2.5 py-1 text-xs font-medium text-[#17221E] transition-colors hover:bg-[#EEF1EF]"
          >
            <span className="h-2 w-2 rounded-full bg-[#176B50]" />
            <span>{user.name}</span>
          </Link>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
