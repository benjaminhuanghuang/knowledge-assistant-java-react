export function ApiOnlineStatus({ apiOnline }: { apiOnline: boolean | null }) {
  return (
    <div
      aria-live="polite"
      className="flex shrink-0 items-center gap-2 rounded-full border bg-card px-2.5 py-1.5 text-xs text-muted-foreground"
      role="status"
    >
      <span
        aria-hidden="true"
        className={`size-1.5 rounded-full ${
          apiOnline === true
            ? "bg-emerald-500"
            : apiOnline === false
              ? "bg-destructive"
              : "animate-pulse bg-amber-500"
        }`}
      />
      <span className="hidden sm:inline">
        {apiOnline === null
          ? "Connecting"
          : apiOnline
            ? "API connected"
            : "API unavailable"}
      </span>
    </div>
  );
}
