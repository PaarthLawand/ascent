import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, Instrument_Sans } from "next/font/google";
import "./globals.css";
import { NavShell, type ContextPanelData } from "@/components/NavShell";
import { db } from "@/db";
import { ensureTablesExist } from "@/db/seed";
import {
  cards,
  revisionSchedules,
  settings,
  weeklyReviews,
} from "@/db/schema";
import { getReadinessSummary } from "@/lib/stats";
import { isAuthenticated } from "@/lib/auth";
import { checkAndApplyComebackMode } from "@/lib/engine/comeback";
import { todayStr } from "@/lib/date";
import { desc, lte } from "drizzle-orm";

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
  themeColor: "#0F0E1A",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  let backupReminderDue = false;
  let reviewDue = false;
  let isComebackMode = false;
  let signedIn = false;
  let contextData: ContextPanelData | undefined;

  try {
    signedIn = await isAuthenticated();
    if (signedIn) {
      ensureTablesExist();
      const today = todayStr();
      isComebackMode = checkAndApplyComebackMode(today).isComebackMode;

      const dueRevCount = db
        .select({ id: revisionSchedules.id })
        .from(revisionSchedules)
        .where(lte(revisionSchedules.dueDate, today))
        .all().length;
      const dueCardCount = db
        .select({ id: cards.id })
        .from(cards)
        .where(lte(cards.dueDate, today))
        .all().length;

      reviewDue = dueRevCount + dueCardCount > 0;

      const row = db.select().from(settings).limit(1).get();
      if (!row?.lastBackupAt) {
        backupReminderDue = true;
      } else {
        const ageMs = Date.now() - new Date(row.lastBackupAt).getTime();
        backupReminderDue = ageMs > 7 * 24 * 60 * 60 * 1000;
      }

      const latestReview = db
        .select({ focus: weeklyReviews.focus })
        .from(weeklyReviews)
        .orderBy(desc(weeklyReviews.weekStart), desc(weeklyReviews.id))
        .limit(1)
        .get();

      contextData = {
        dueRevisionsCount: dueRevCount,
        lastWeekFocus: latestReview?.focus?.trim() || null,
        letterExcerpt: row?.letterToSelf?.trim() || null,
        targetApplyDate: row?.targetApplyDate ?? null,
        isComebackMode,
        readinessPct: getReadinessSummary().overallPct,
      };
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
          backupReminderDue={backupReminderDue}
          reviewDue={reviewDue}
          isComebackMode={isComebackMode}
          contextData={contextData}
        >
          {children}
        </NavShell>
      </body>
    </html>
  );
}
