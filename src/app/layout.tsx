import type { Metadata } from "next";
import { auth } from "@/auth";
import { prisma } from "@/lib/prisma";
import "./globals.css";

export const metadata: Metadata = {
  title: "Nexus AI — Your ideas, in good company",
  description: "A focused AI workspace for thoughtful conversations, ideas, and everyday problem-solving.",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  let theme = "dark";
  try {
    const session = await auth();
    if (session?.user?.id) {
      const settings = await prisma.userSettings.findUnique({
        where: { userId: session.user.id },
        select: { theme: true },
      });
      if (settings?.theme === "light" || settings?.theme === "dark") {
        theme = settings.theme;
      }
    }
  } catch {
    // Fallback to dark theme if DB is unreachable during build/initial boot
  }

  return (
    <html lang="en" className={theme === "dark" ? "dark" : ""}>
      <body className="min-h-screen bg-zinc-50 text-zinc-900 antialiased selection:bg-indigo-500/30 dark:bg-zinc-950 dark:text-zinc-100">
        {children}
      </body>
    </html>
  );
}
