"use client";

import { useState } from "react";
import { Sheet } from "./ui/Sheet";
import { Button } from "./ui/Button";

interface SummitCardShareProps {
  readinessPct: number;
  activeDays: number;
  itemsDone: number;
  weeklyFocus: string | null;
}

export function SummitCardShare({
  readinessPct,
  activeDays,
  itemsDone,
  weeklyFocus,
}: SummitCardShareProps) {
  const [open, setOpen] = useState(false);
  const [includeActiveDays, setIncludeActiveDays] = useState(true);
  const [includeItemsDone, setIncludeItemsDone] = useState(true);
  const [includeFocus, setIncludeFocus] = useState(Boolean(weeklyFocus));
  const [sharing, setSharing] = useState(false);

  async function generatePngBlob(): Promise<Blob | null> {
    const canvas = document.createElement("canvas");
    canvas.width = 1080;
    canvas.height = 1350;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;

    // Background (Sunrise dusk)
    const sky = ctx.createLinearGradient(0, 0, 0, 860);
    sky.addColorStop(0, "#14151C");
    sky.addColorStop(0.55, "#2D2333");
    sky.addColorStop(1, "#1F2029");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, 1080, 1350);

    // Sun position = readiness %
    const pct = Math.max(0, Math.min(100, readinessPct));
    const sunX = 220 + (pct / 100) * 640;
    const sunY = 580 - (pct / 100) * 320;
    ctx.fillStyle = "#FFC21A";
    ctx.beginPath();
    ctx.arc(sunX, sunY, 72, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#FF7A2E";
    ctx.beginPath();
    ctx.arc(sunX, sunY, 46, 0, Math.PI * 2);
    ctx.fill();

    // Far ridge
    ctx.fillStyle = "rgba(255, 122, 46, 0.18)";
    ctx.beginPath();
    ctx.moveTo(0, 900);
    ctx.lineTo(180, 560);
    ctx.lineTo(390, 690);
    ctx.lineTo(620, 490);
    ctx.lineTo(860, 650);
    ctx.lineTo(1080, 540);
    ctx.lineTo(1080, 900);
    ctx.closePath();
    ctx.fill();

    // Near ridge
    ctx.fillStyle = "#1F2029";
    ctx.beginPath();
    ctx.moveTo(0, 1350);
    ctx.lineTo(0, 780);
    ctx.lineTo(280, 680);
    ctx.lineTo(540, 620);
    ctx.lineTo(840, 520);
    ctx.lineTo(1080, 580);
    ctx.lineTo(1080, 1350);
    ctx.closePath();
    ctx.fill();

    // Climbed trail line
    const trailEndX = 80 + (pct / 100) * 840;
    const trailEndY = 760 - (pct / 100) * 210;
    ctx.strokeStyle = "#FF7A2E";
    ctx.lineWidth = 8;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(80, 760);
    ctx.lineTo(trailEndX, trailEndY);
    ctx.stroke();

    // Marker
    ctx.fillStyle = "#FFC21A";
    ctx.beginPath();
    ctx.arc(trailEndX, trailEndY, 14, 0, Math.PI * 2);
    ctx.fill();

    // Brand & Readiness %
    ctx.fillStyle = "#A8A9B3";
    ctx.font = "500 30px sans-serif";
    ctx.fillText("Ascent", 96, 120);

    ctx.fillStyle = "#F6F4F0";
    ctx.font = "600 128px sans-serif";
    ctx.fillText(`${pct}%`, 96, 980);

    ctx.fillStyle = "#A8A9B3";
    ctx.font = "400 32px sans-serif";
    ctx.fillText("readiness altitude", 96, 1030);

    // Optional chosen stats
    const statLine: string[] = [];
    if (includeActiveDays) statLine.push(`${activeDays} active days`);
    if (includeItemsDone) statLine.push(`${itemsDone} items done`);
    if (statLine.length > 0) {
      ctx.fillStyle = "#F6F4F0";
      ctx.font = "500 36px sans-serif";
      ctx.fillText(statLine.join("  /  "), 96, 1135);
    }

    if (includeFocus && weeklyFocus) {
      ctx.fillStyle = "#A8A9B3";
      ctx.font = "400 30px sans-serif";
      ctx.fillText(`Focus: ${weeklyFocus.slice(0, 48)}`, 96, 1220);
    }

    return new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
  }

  async function handleShare() {
    setSharing(true);
    try {
      const blob = await generatePngBlob();
      if (!blob) return;
      const file = new File([blob], "ascent-summit-card.png", {
        type: "image/png",
      });

      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({
          files: [file],
          title: "My Ascent snapshot",
        });
      } else {
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "ascent-summit-card.png";
        a.click();
        URL.revokeObjectURL(url);
      }
      setOpen(false);
    } finally {
      setSharing(false);
    }
  }

  return (
    <>
      <Button
        type="button"
        size="sm"
        variant="secondary"
        onClick={() => setOpen(true)}
      >
        Share card
      </Button>

      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        title="Summit card"
        subtitle="Choose what to include in your PNG snapshot."
      >
        <div className="space-y-4">
          <div className="space-y-2 text-sm text-[var(--ink)]">
            <label className="flex items-center gap-3 min-h-[44px] cursor-pointer">
              <input
                type="checkbox"
                checked={includeActiveDays}
                onChange={(e) => setIncludeActiveDays(e.target.checked)}
              />
              Include active days ({activeDays})
            </label>
            <label className="flex items-center gap-3 min-h-[44px] cursor-pointer">
              <input
                type="checkbox"
                checked={includeItemsDone}
                onChange={(e) => setIncludeItemsDone(e.target.checked)}
              />
              Include items done ({itemsDone})
            </label>
            {weeklyFocus && (
              <label className="flex items-center gap-3 min-h-[44px] cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeFocus}
                  onChange={(e) => setIncludeFocus(e.target.checked)}
                />
                Include weekly focus
              </label>
            )}
          </div>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="ghost" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button
              type="button"
              variant="primary"
              disabled={sharing}
              onClick={handleShare}
            >
              {sharing ? "Creating..." : "Share or download PNG"}
            </Button>
          </div>
        </div>
      </Sheet>
    </>
  );
}
