import "../globals.css";
import { fontVariables } from "@/lib/fonts";
import { SITE_URL } from "@/lib/site";

// Root layout for the admin (English only, never indexed).
export const metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: "Admin", template: "%s | Gro Bulla" },
  robots: { index: false, follow: false },
};

export default function AdminRootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className={`${fontVariables} font-sans antialiased`}>{children}</body>
    </html>
  );
}
