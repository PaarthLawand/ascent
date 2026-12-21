import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Instrument_Sans } from "next/font/google";
import "./globals.css";
import { NavShell } from "@/components/NavShell";
import { db } from "@/db";
import { ensureTablesExist } from "@/db/seed";
import { applications, mockEvents, topics } from "@/db/schema";
import { getReadinessSummary } from "@/lib/stats";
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

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  let worldReadinessPct = 0;
  let worldMilestones: WorldFlag[] = [];

  try {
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
          worldReadinessPct={worldReadinessPct}
          worldMilestones={worldMilestones}
        >
          {children}
        </NavShell>
      </body>
    </html>
  );
}
