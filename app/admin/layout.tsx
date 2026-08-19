import type { Metadata } from "next";
import { Inter } from "next/font/google";
import { AuthProvider } from "@/lib/auth-context";
import AdminShell from "@/components/layout/AdminShell";
import "../globals.css";

/**
 * ადმინის root layout.
 *
 * `app/layout.tsx` არ არსებობს, ამიტომ ეს ფაილი დამოუკიდებელი root layout-ია და
 * თავად წერს <html>/<body>-ს. სტატიკური სეგმენტი `admin` დინამიურ `[locale]`-ს
 * ჯობნის, ანუ /admin საჯარო საიტის ხეში არ ხვდება — ლოკალის პრეფიქსი, საიტის
 * ფონტები და LocaleProvider აქ არ ვრცელდება.
 *
 * ადმინკა მხოლოდ ქართულია — მენეჯერს სამი ენა არ სჭირდება.
 */

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "მართვის პანელი | Geo Marti",
  // ადმინკა საძიებო სისტემებში არ უნდა მოხვდეს
  robots: { index: false, follow: false, nocache: true },
};

export default function AdminRootLayout({ children }: LayoutProps<"/admin">) {
  return (
    <html lang="ka" className={`${inter.variable} h-full antialiased`}>
      <body className="admin-layout min-h-full bg-surface-alt">
        <AuthProvider>
          <AdminShell>{children}</AdminShell>
        </AuthProvider>
      </body>
    </html>
  );
}
