import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import {
  SESSION_COOKIE_NAME,
  SESSION_MAX_AGE_SECONDS,
  signSessionToken,
} from "@/lib/sessionToken";

const MAX_ATTEMPTS = 5;
const WINDOW_MS = 10 * 60 * 1000; // 10 minutes

const globalForRate = globalThis as unknown as {
  loginAttempts?: Map<string, number[]>;
};

const attemptsMap: Map<string, number[]> = (globalForRate.loginAttempts ??=
  new Map<string, number[]>());

function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return request.headers.get("x-real-ip") ?? "local";
}

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const recent = (attemptsMap.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  attemptsMap.set(ip, recent);
  return recent.length >= MAX_ATTEMPTS;
}

function recordFailedAttempt(ip: string) {
  const now = Date.now();
  const recent = (attemptsMap.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  recent.push(now);
  attemptsMap.set(ip, recent);
}

export async function POST(request: Request) {
  const ip = getClientIp(request);

  if (isRateLimited(ip)) {
    return NextResponse.json(
      {
        error: "Too many attempts. Please wait a few minutes and try again.",
      },
      { status: 429 }
    );
  }

  const hash = process.env.APP_PASSWORD_HASH;
  if (!hash || !process.env.SESSION_SECRET) {
    return NextResponse.json(
      {
        error:
          "Server sign-in is not configured yet. Set APP_PASSWORD_HASH and SESSION_SECRET.",
      },
      { status: 503 }
    );
  }

  const body = await request.json().catch(() => ({}));
  const password = typeof body?.password === "string" ? body.password : "";

  if (!password) {
    return NextResponse.json(
      { error: "Enter your password to sign in." },
      { status: 400 }
    );
  }

  const valid = await bcrypt.compare(password, hash);
  if (!valid) {
    recordFailedAttempt(ip);
    return NextResponse.json(
      { error: "That password did not match. Please try again." },
      { status: 401 }
    );
  }

  // Clear attempts on success
  attemptsMap.delete(ip);

  const token = await signSessionToken("owner");
  if (!token) {
    return NextResponse.json(
      { error: "Unable to create session." },
      { status: 500 }
    );
  }

  const response = NextResponse.json({ ok: true });
  response.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_MAX_AGE_SECONDS,
  });
  return response;
}
