import type { Metadata, Viewport } from "next";
// @ts-expect-error Next.js processes this global stylesheet import.
import "./globals.css";

export const metadata: Metadata = {
  title: "TempoFlow — Freelancer Project & Time Manager",
  description:
    "Manage client projects, Kanban tasks, 14-day timelines, focus blocks, and billable time logs in one place.",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "TempoFlow",
  },
  icons: {
    icon: "/icons/icon-192.png",
    apple: "/icons/icon-192.png",
  },
};

export const viewport: Viewport = {
  themeColor: "#4F46E5",
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="antialiased selection:bg-indigo-100 selection:text-indigo-900">
        {children}
      </body>
    </html>
  );
}
