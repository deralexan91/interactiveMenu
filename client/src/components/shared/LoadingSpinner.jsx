export default function LoadingSpinner({ label = 'Cargando…', fullScreen = false }) {
  return (
    <div
      role="status"
      className={`flex flex-col items-center justify-center gap-3 text-ink-mute ${fullScreen ? 'min-h-dvh' : 'py-16'}`}
    >
      <span className="size-7 animate-spin rounded-full border-2 border-line border-t-ink" aria-hidden="true" />
      <span className="text-sm">{label}</span>
    </div>
  );
}
