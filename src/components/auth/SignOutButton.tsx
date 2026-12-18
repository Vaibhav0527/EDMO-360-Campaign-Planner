"use client";

import { useState } from "react";
import { signOut } from "next-auth/react";
import { LogOut } from "lucide-react";

interface SignOutButtonProps {
  variant?: "sidebar" | "outline";
}

export function SignOutButton({ variant = "outline" }: SignOutButtonProps) {
  const [pending, setPending] = useState(false);

  const [failed, setFailed] = useState(false);

  async function handleSignOut() {
    setPending(true);
    setFailed(false);
    try {
      await signOut({ redirect: false, redirectTo: "/login" });
      const response = await fetch("/api/auth/session", { cache: "no-store" });
      if (!response.ok || (await response.json()) !== null) {
        throw new Error("Session still active");
      }
      window.location.replace("/login");
    } catch {
      setPending(false);
      setFailed(true);
    }
  }

  if (variant === "sidebar") {
    return (
      <button
        type="button"
        onClick={handleSignOut}
        disabled={pending}
        className="flex w-full items-center gap-2 rounded-md px-2.5 py-1.5 text-xs font-medium text-[#C8D5D0] transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white disabled:opacity-60"
      >
        <LogOut className="h-3.5 w-3.5 shrink-0" />
        <span>{pending ? "Signing out..." : failed ? "Sign out failed. Retry" : "Sign out"}</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={handleSignOut}
      disabled={pending}
      className="inline-flex items-center gap-2 rounded-md border border-[#E0E5E2] bg-white px-3.5 py-2 text-xs font-medium text-[#17221E] transition-colors hover:bg-[#F7F8FA] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#176B50] disabled:opacity-60"
    >
      <LogOut className="h-3.5 w-3.5 text-[#68736E]" />
      <span>{pending ? "Signing out..." : failed ? "Sign out failed. Retry" : "Sign out"}</span>
    </button>
  );
}
