import type { Metadata } from "next";
import Link from "next/link";
import { Leaf, LogOut } from "lucide-react";
import { requireAdmin } from "@/server/admin/auth";
import { logoutAction } from "@/app/admin/actions";

export const metadata: Metadata = { title: "Admin", robots: { index: false } };
export const dynamic = "force-dynamic";

const nav = [
  { href: "/admin/orders", label: "Orders" },
  { href: "/admin/products", label: "Products" },
  { href: "/admin/settings", label: "Settings" },
];

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  await requireAdmin();
  return (
    <div className="min-h-screen bg-muted">
      <header className="bg-white border-b border-border">
        <div className="container mx-auto px-6 h-16 flex items-center gap-6">
          <Link href="/admin/orders" className="flex items-center gap-2 font-bold">
            <span className="bg-accent p-1 rounded-md"><Leaf className="w-4 h-4 text-white" /></span>
            <span className="hidden sm:inline">Gro admin</span>
          </Link>
          <nav className="flex items-center gap-1 text-sm">
            {nav.map((n) => (
              <Link key={n.href} href={n.href} className="px-3 py-2 rounded-lg font-medium text-foreground/70 hover:text-foreground hover:bg-muted">
                {n.label}
              </Link>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-3 text-sm">
            <Link href="/" className="hidden sm:inline text-foreground/60 hover:text-foreground">View site</Link>
            <form action={logoutAction}>
              <button type="submit" className="inline-flex items-center gap-1.5 text-foreground/60 hover:text-foreground" aria-label="Sign out">
                <LogOut className="w-4 h-4" /> <span className="hidden sm:inline">Sign out</span>
              </button>
            </form>
          </div>
        </div>
      </header>
      <main className="container mx-auto px-6 py-8">{children}</main>
    </div>
  );
}
