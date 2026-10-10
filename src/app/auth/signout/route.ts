import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getAppOrigin } from "@/lib/origin";

export async function POST(request: Request) {
  const supabase = createClient();
  await supabase.auth.signOut();

  // If called via fetch/client navigation, return ok response so client handles route directly
  const accept = request.headers.get("accept") || "";
  if (accept.includes("application/json") || request.headers.get("sec-fetch-mode") === "cors") {
    return NextResponse.json({ success: true });
  }

  // Fallback for direct browser form POST: redirect to /login preserving public origin
  const origin = getAppOrigin(request.headers);
  const url = new URL("/login", origin);
  return NextResponse.redirect(url, { status: 303 });
}

export async function GET(request: Request) {
  return POST(request);
}
