"use client";

import { AlertTriangle, RotateCcw } from "lucide-react";

interface WorkspaceErrorProps {
  error: Error;
  reset: () => void;
}

export default function WorkspaceError({ error, reset }: WorkspaceErrorProps) {
  return (
    <div className="rounded-lg border border-[#F3D0D0] bg-white p-6">
      <div className="flex items-start gap-3">
        <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-[#991B1B]" />
        <div className="space-y-2">
          <h2 className="text-sm font-semibold text-[#17221E]">
            Unable to load workspace view
          </h2>
          <p className="text-xs text-[#68736E]">
            {error.message || "An unexpected error occurred while loading data."}
          </p>
          <button
            type="button"
            onClick={reset}
            className="inline-flex items-center gap-1.5 rounded-md border border-[#E0E5E2] bg-[#F7F8FA] px-3 py-1.5 text-xs font-medium text-[#17221E] hover:bg-[#EEF1EF]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Retry</span>
          </button>
        </div>
      </div>
    </div>
  );
}
