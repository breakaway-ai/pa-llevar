/** Shown while a panel screen loads on a slow connection. */
export default function PanelLoading() {
  return (
    <div className="flex flex-col gap-5" aria-busy="true">
      <p className="sr-only" role="status">
        Cargando…
      </p>
      <div aria-hidden className="flex flex-col gap-2">
        <div className="h-9 w-56 rounded-xl bg-line motion-safe:animate-pulse" />
        <div className="h-4 w-full max-w-md rounded-lg bg-line/70 motion-safe:animate-pulse" />
      </div>
      <div aria-hidden className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <div key={i} className="card h-40 bg-papel motion-safe:animate-pulse" />
        ))}
      </div>
    </div>
  );
}
