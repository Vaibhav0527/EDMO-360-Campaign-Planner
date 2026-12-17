"use client";

import { useState } from "react";
import { signIn } from "next-auth/react";
import { AlertCircle, ArrowRight, Lock, Mail } from "lucide-react";

import { sanitizeCallbackUrl } from "@/lib/auth/redirects";

interface LoginFormProps {
  callbackUrl?: string;
}

export function LoginForm({ callbackUrl = "/" }: LoginFormProps) {
  const safeCallbackUrl = sanitizeCallbackUrl(callbackUrl);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setPending(true);

    try {
      const result = await signIn("credentials", {
        email: email.trim(),
        password,
        redirect: false,
      });

      if (result?.error) {
        setError("Invalid email or password. Please verify your credentials.");
        setPending(false);
        return;
      }

      window.location.assign(safeCallbackUrl);
    } catch {
      setError("Unable to sign in right now. Please try again.");
      setPending(false);
    }
  }

  function fillDemoAccount(demoEmail: string, demoPassword: string) {
    setEmail(demoEmail);
    setPassword(demoPassword);
    setError(null);
  }

  return (
    <div className="space-y-5">
      <form onSubmit={handleSubmit} className="space-y-4">
        {error ? (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-md border border-[#F3D0D0] bg-[#FEF2F2] px-3 py-2.5 text-xs text-[#991B1B]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{error}</span>
          </div>
        ) : null}

        <div className="space-y-1.5">
          <label
            htmlFor="email"
            className="block text-xs font-medium text-[#17221E]"
          >
            University Email
          </label>
          <div className="relative">
            <Mail className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#68736E]" />
            <input
              id="email"
              name="email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@connected.example.edu"
              className="w-full rounded-md border border-[#E0E5E2] bg-white py-2 pr-3 pl-9 text-sm text-[#17221E] placeholder:text-[#9CA3AF] focus:border-[#176B50] focus:outline-none"
            />
          </div>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="password"
            className="block text-xs font-medium text-[#17221E]"
          >
            Password
          </label>
          <div className="relative">
            <Lock className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#68736E]" />
            <input
              id="password"
              name="password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              className="w-full rounded-md border border-[#E0E5E2] bg-white py-2 pr-3 pl-9 text-sm text-[#17221E] placeholder:text-[#9CA3AF] focus:border-[#176B50] focus:outline-none"
            />
          </div>
        </div>

        <button
          type="submit"
          disabled={pending}
          className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-[#176B50] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#125640] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#176B50] disabled:opacity-60"
        >
          <span>{pending ? "Signing in..." : "Sign in to Workspace"}</span>
          <ArrowRight className="h-4 w-4" />
        </button>
      </form>

      <div className="border-t border-[#E0E5E2] pt-4">
        <p className="text-[11px] font-medium uppercase tracking-wider text-[#68736E]">
          Fictional Demo Accounts (Connected University)
        </p>
        <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
          <button
            type="button"
            onClick={() =>
              fillDemoAccount(
                "maya.chen@connected.example.edu",
                "Marketing@2026!",
              )
            }
            className="rounded-md border border-[#E0E5E2] bg-[#F7F8FA] p-2.5 text-left transition-colors hover:border-[#176B50] hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#176B50]"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#17221E]">
                Maya Chen
              </span>
              <span className="rounded bg-[#E6F2ED] px-1.5 py-0.5 text-[10px] font-medium text-[#176B50]">
                MARKETING
              </span>
            </div>
            <p className="mt-1 truncate font-mono text-[11px] text-[#68736E]">
              maya.chen@connected.example.edu
            </p>
            <p className="mt-0.5 text-[11px] text-[#68736E]">
              Full planner &amp; launch access
            </p>
          </button>

          <button
            type="button"
            onClick={() =>
              fillDemoAccount(
                "alex.rivera@connected.example.edu",
                "Admissions@2026!",
              )
            }
            className="rounded-md border border-[#E0E5E2] bg-[#F7F8FA] p-2.5 text-left transition-colors hover:border-[#176B50] hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#176B50]"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#17221E]">
                Alex Rivera
              </span>
              <span className="rounded bg-[#F3F4F6] px-1.5 py-0.5 text-[10px] font-medium text-[#4B5563]">
                ADMISSIONS
              </span>
            </div>
            <p className="mt-1 truncate font-mono text-[11px] text-[#68736E]">
              alex.rivera@connected.example.edu
            </p>
            <p className="mt-0.5 text-[11px] text-[#68736E]">
              Blocked from planner (RBAC)
            </p>
          </button>
        </div>
      </div>
    </div>
  );
}
