export function LoadingBar({ label, progress }: { label: string; progress?: number }) {
  return (
    <div role="status" className="pointer-events-none absolute inset-0 grid place-items-center">
      <div className="w-48">
        <p className="text-xs text-ink">{label}</p>
        <div className="mt-2 h-0.5 bg-ink/15">
          <div
            className="h-full bg-ink transition-[width] duration-200"
            style={{ width: `${progress ?? 15}%` }}
          />
        </div>
      </div>
    </div>
  )
}
