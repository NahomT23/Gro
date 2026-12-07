import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Leaf } from "lucide-react";
import LoginForm from "@/components/admin/LoginForm";
import { isAdmin } from "@/server/admin/auth";

export const metadata: Metadata = { title: "Admin sign in", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function AdminLoginPage() {
  if (await isAdmin()) redirect("/admin/orders");
  return (
    <main className="min-h-screen flex items-center justify-center px-6 bg-muted">
      <div className="w-full max-w-sm bg-white rounded-3xl border border-border shadow-xl p-8">
        <div className="flex items-center gap-2 mb-6">
          <div className="bg-accent p-1.5 rounded-lg"><Leaf className="w-5 h-5 text-white" /></div>
          <span className="text-xl font-bold">Gro <span className="text-accent">Bulla</span> admin</span>
        </div>
        <LoginForm />
      </div>
    </main>
  );
}
