import type { Metadata } from "next";
import { LoginForm } from "@/components/LoginForm";

export const metadata: Metadata = { title: "Admin login", robots: { index: false } };

export default function LoginPage() {
  return (
    <main className="grid min-h-dvh place-items-center bg-surface p-4">
      <div className="card w-full max-w-sm sm:p-7">
        <h1 className="mb-4 text-xl font-extrabold">Admin login</h1>
        <LoginForm />
      </div>
    </main>
  );
}
