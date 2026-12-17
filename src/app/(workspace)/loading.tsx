export default function WorkspaceLoading() {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading workspace">
      <div className="h-7 w-56 animate-pulse rounded-md bg-[#E0E5E2]" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[1, 2, 3, 4].map((item) => (
          <div
            key={item}
            className="h-22 animate-pulse rounded-lg border border-[#E0E5E2] bg-white p-4"
          />
        ))}
      </div>
      <div className="h-64 animate-pulse rounded-lg border border-[#E0E5E2] bg-white" />
    </div>
  );
}
