"use client";

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="wrap grid min-h-dvh place-content-center justify-items-center gap-4 text-center">
      <h1 className="text-3xl font-extrabold">Something went wrong</h1>
      <button type="button" className="btn btn-primary" onClick={reset}>Try again</button>
    </main>
  );
}
