import Link from "next/link";
import { ShieldCheck, ShieldOff } from "lucide-react";
import { requireAuthenticatedPageAccess } from "@/lib/auth/session";
import { SignOutButton } from "@/components/auth/SignOutButton";

export default async function ProfilePage() {
  const user = await requireAuthenticatedPageAccess();
  const isMarketing = user.role === "MARKETING";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-lg font-semibold tracking-tight text-[#17221E]">
            Profile &amp; Session
          </h1>
          <p className="mt-0.5 text-xs text-[#68736E]">
            Authenticated Connected University account and server-enforced role
            permissions.
          </p>
        </div>

        <SignOutButton />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="rounded-lg border border-[#E0E5E2] bg-white p-5">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-[#68736E]">
            Account Details
          </h2>
          <dl className="mt-4 space-y-3 text-xs">
            <div className="flex items-center justify-between border-b border-[#E0E5E2] pb-2">
              <dt className="text-[#68736E]">Full Name</dt>
              <dd className="font-medium text-[#17221E]">{user.name}</dd>
            </div>
            <div className="flex items-center justify-between border-b border-[#E0E5E2] pb-2">
              <dt className="text-[#68736E]">Email</dt>
              <dd className="font-mono text-[#17221E]">{user.email}</dd>
            </div>
            <div className="flex items-center justify-between border-b border-[#E0E5E2] pb-2">
              <dt className="text-[#68736E]">Title</dt>
              <dd className="font-medium text-[#17221E]">{user.title}</dd>
            </div>
            <div className="flex items-center justify-between">
              <dt className="text-[#68736E]">Authoritative Role</dt>
              <dd className="rounded bg-[#E6F2ED] px-2 py-0.5 font-mono text-[11px] font-semibold text-[#176B50]">
                {user.role}
              </dd>
            </div>
          </dl>
        </section>

        <section className="rounded-lg border border-[#E0E5E2] bg-white p-5">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-[#68736E]">
            Access Policy
          </h2>
          <div className="mt-4 flex items-start gap-3">
            {isMarketing ? (
              <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-[#176B50]" />
            ) : (
              <ShieldOff className="mt-0.5 h-5 w-5 shrink-0 text-[#991B1B]" />
            )}
            <div className="space-y-2 text-xs">
              <p className="font-medium text-[#17221E]">
                {isMarketing
                  ? "Full Campaign Planner Access Granted"
                  : "Campaign Planner Access Restricted"}
              </p>
              <p className="leading-relaxed text-[#68736E]">
                {isMarketing
                  ? "You can create event briefs, review channel recommendations, approve assets, view the activity log, and launch campaigns."
                  : "Admissions advisors are blocked from the Campaign Planner in both the UI and server APIs."}
              </p>
              <div className="pt-1">
                {isMarketing ? (
                  <Link
                    href="/planner"
                    className="inline-flex items-center rounded-md bg-[#176B50] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#125640]"
                  >
                    Go to Campaign Planner
                  </Link>
                ) : (
                  <Link
                    href="/access-denied"
                    className="inline-flex items-center rounded-md border border-[#E0E5E2] bg-[#F7F8FA] px-3 py-1.5 text-xs font-medium text-[#17221E] hover:bg-[#EEF1EF]"
                  >
                    View Access Policy
                  </Link>
                )}
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
