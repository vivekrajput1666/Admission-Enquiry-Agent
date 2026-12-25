import Link from "next/link";

export default function NotFound() {
  return (
    <main className="wrap grid min-h-dvh place-content-center justify-items-center gap-4 text-center">
      <h1 className="text-3xl font-extrabold">Page not found</h1>
      <Link href="/" className="btn btn-primary">Go to home page</Link>
    </main>
  );
}
