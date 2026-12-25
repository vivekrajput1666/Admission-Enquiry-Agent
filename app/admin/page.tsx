import type { Metadata } from "next";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { AdminDashboard } from "@/components/AdminDashboard";
import { SESSION_COOKIE, verifySession } from "@/lib/auth";

export const metadata: Metadata = { title: "Admin", robots: { index: false } };

export default async function AdminPage() {
  const store = await cookies();
  if (!verifySession(store.get(SESSION_COOKIE)?.value)) redirect("/admin/login");
  return <AdminDashboard />;
}
