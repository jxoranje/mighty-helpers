export default function Loading() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-var(--background)] px-4 py-5 text-[var(--foreground)] sm:px-6 sm:py-8">
      <div className="text-center">
        <div className="text-6xl animate-bounce" aria-hidden="true">⭐</div>
        <p className="mt-4 text-xl font-semibold">Getting your chores ready…</p>
      </div>
    </main>
  );
}