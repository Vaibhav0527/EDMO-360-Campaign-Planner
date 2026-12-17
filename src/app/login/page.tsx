import { redirect } from "next/navigation";
import { getServerSessionUser } from "@/lib/auth/session";
import { sanitizeCallbackUrl } from "@/lib/auth/redirects";
import { LoginForm } from "@/components/auth/LoginForm";

interface LoginPageProps {
  searchParams: Promise<{ callbackUrl?: string }>;
}

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const user = await getServerSessionUser();
  if (user) {
    redirect(user.role === "MARKETING" ? "/" : "/access-denied");
  }

  const resolvedParams = await searchParams;
  const callbackUrl = sanitizeCallbackUrl(resolvedParams.callbackUrl);

  return (
    <div className="flex min-h-screen flex-col justify-center bg-[#F7F8FA] px-4 py-12">
      <div className="mx-auto w-full max-w-md space-y-6">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-md bg-[#142B26] text-xs font-semibold tracking-wider text-white">
            CU
          </div>
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-[#68736E]">
              Connected University
            </p>
            <h1 className="text-base font-semibold text-[#17221E]">
              EDMO 360 Campaign Planner
            </h1>
          </div>
        </div>

        <div className="rounded-lg border border-[#E0E5E2] bg-white p-6">
          <div className="mb-5 border-b border-[#E0E5E2] pb-4">
            <h2 className="text-sm font-semibold text-[#17221E]">
              Sign in to your workspace
            </h2>
            <p className="mt-1 text-xs text-[#68736E]">
              Role-based access is enforced server-side. Only Marketing users
              may access campaign planning tools.
            </p>
          </div>

          <LoginForm callbackUrl={callbackUrl} />
        </div>

        <p className="text-center text-[11px] text-[#68736E]">
          Fictional prototype environment · @connected.example.edu accounts only
        </p>
      </div>
    </div>
  );
}
