import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Instrument_Sans } from "next/font/google";
import "./globals.css";
import { NavShell } from "@/components/NavShell";
import { db } from "@/db";
import { ensureTablesExist } from "@/db/seed";
import { applications, mockEvents, settings, topics } from "@/db/schema";
import { getReadinessSummary } from "@/lib/stats";
import { isAuthenticated } from "@/lib/auth";
import { gte } from "drizzle-orm";
import type { WorldFlag } from "@/components/WorldScene";

const bricolage = Bricolage_Grotesque({
  variable: "--font-display",
  subsets: ["latin"],
  weight: ["500", "600", "700"],
});

const instrument = Instrument_Sans({
  variable: "--font-body",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

export const metadata: Metadata = {
  title: "Ascent",
  description: "Personal SDE readiness engine.",
  manifest: "/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Ascent",
  },
  icons: {
    icon: "/icons/icon.svg",
    apple: "/icons/icon.svg",
  },
};

export const viewport: Viewport = {
  themeColor: "#14151C",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  let worldReadinessPct = 0;
  let worldMilestones: WorldFlag[] = [];
  let backupReminderDue = false;
  let signedIn = false;

  try {
    signedIn = await isAuthenticated();
    if (signedIn) {
      ensureTablesExist();
      worldReadinessPct = getReadinessSummary().overallPct;
      const solidTopics = db
        .select({ id: topics.id })
        .from(topics)
        .where(gte(topics.masteryLevel, 3))
        .all();
      const mocks = db.select({ id: mockEvents.id }).from(mockEvents).all();
      const apps = db.select({ id: applications.id }).from(applications).all();
      worldMilestones = [
        ...solidTopics.map((t) => ({ id: `t-${t.id}`, kind: "topic" as const })),
        ...mocks.map((m) => ({ id: `m-${m.id}`, kind: "mock" as const })),
        ...apps.map((a) => ({ id: `a-${a.id}`, kind: "application" as const })),
      ];

      const row = db
        .select({ lastBackupAt: settings.lastBackupAt })
        .from(settings)
        .limit(1)
        .get();
      if (!row?.lastBackupAt) {
        backupReminderDue = true;
      } else {
        const ageMs = Date.now() - new Date(row.lastBackupAt).getTime();
        backupReminderDue = ageMs > 7 * 24 * 60 * 60 * 1000;
      }
    }
  } catch {
    // Fallback cleanly if DB is initializing
  }

  return (
    <html
      lang="en"
      className={`${bricolage.variable} ${instrument.variable} h-full`}
      suppressHydrationWarning
    >
      <body className="min-h-full">
        <NavShell
          signedIn={signedIn}
          worldReadinessPct={worldReadinessPct}
          worldMilestones={worldMilestones}
          backupReminderDue={backupReminderDue}
        >
          {children}
        </NavShell>
      </body>
    </html>
  );
}
