import Link from "next/link";
import { ShieldAlert, UserCheck } from "lucide-react";
import { requireAuthenticatedPageAccess } from "@/lib/auth/session";
import { SignOutButton } from "@/components/auth/SignOutButton";

export default async function AccessDeniedPage() {
  const user = await requireAuthenticatedPageAccess();

  return (
    <div className="flex min-h-screen flex-col justify-center bg-[#F7F8FA] px-4 py-12">
      <div className="mx-auto w-full max-w-lg rounded-lg border border-[#E0E5E2] bg-white p-6">
        <div className="flex items-start gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-[#F3D0D0] bg-[#FEF2F2] text-[#991B1B]">
            <ShieldAlert className="h-5 w-5" />
          </div>
          <div className="space-y-1">
            <p className="text-xs font-medium uppercase tracking-wider text-[#991B1B]">
              403 · Access Restricted
            </p>
            <h1 className="text-base font-semibold text-[#17221E]">
              Campaign Planner Access Denied
            </h1>
            <p className="text-xs leading-relaxed text-[#68736E]">
              You are signed in as{" "}
              <span className="font-medium text-[#17221E]">{user.name}</span> (
              <span className="font-mono">{user.email}</span>) with role{" "}
              <span className="font-mono font-semibold text-[#17221E]">
                {user.role}
              </span>
              . Admissions advisors are restricted from using the EDMO 360
              Campaign Planner through both the user interface and server APIs.
            </p>
          </div>
        </div>

        <div className="mt-5 rounded-md border border-[#E0E5E2] bg-[#F7F8FA] p-3.5 text-xs text-[#68736E]">
          <p className="font-medium text-[#17221E]">Enforced Boundaries</p>
          <ul className="mt-1.5 list-disc space-y-1 pl-4">
            <li>
              Direct navigation to <code className="font-mono">/</code>,{" "}
              <code className="font-mono">/planner</code>, and{" "}
              <code className="font-mono">/activity</code> is blocked.
            </li>
            <li>
              Server endpoints (<code className="font-mono">/api/campaigns</code>
              , <code className="font-mono">/api/activity</code>) return{" "}
              <code className="font-mono">403 Forbidden</code>.
            </li>
          </ul>
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[#E0E5E2] pt-4">
          <Link
            href="/profile"
            className="inline-flex items-center gap-2 rounded-md border border-[#E0E5E2] bg-white px-3.5 py-2 text-xs font-medium text-[#17221E] transition-colors hover:bg-[#F7F8FA]"
          >
            <UserCheck className="h-3.5 w-3.5 text-[#68736E]" />
            <span>View Profile</span>
          </Link>

          <SignOutButton />
        </div>
      </div>
    </div>
  );
}
