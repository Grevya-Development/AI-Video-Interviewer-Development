import { NextResponse, type NextRequest } from "next/server";
import { createServerClient, type CookieOptions } from "@supabase/ssr";

type CookieToSet = { name: string; value: string; options?: CookieOptions };

// Refreshes the Supabase auth session and gates the HR dashboard.
// Candidate (`/join/...`) and report (`/r/...`) links are public by token.
export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Only the HR areas, auth pages, and root landing page need the auth check +
  // session refresh. Public pages (candidate /join, report /r, APIs) skip it
  // entirely — saving an auth round-trip on every such request.
  // Areas requiring auth: HR dashboard/interviews, candidate dashboard, and auth pages.
  const needsAuth =
    pathname.startsWith("/dashboard") ||
    pathname.startsWith("/candidate/dashboard") ||
    pathname.startsWith("/interview") ||
    pathname === "/login" ||
    pathname === "/signup";

  if (!needsAuth) return NextResponse.next();

  let response = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet: CookieToSet[]) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          );
          response = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
        },
      },
    },
  );

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const userRole =
    user?.user_metadata?.role?.toUpperCase() === "CANDIDATE" ? "CANDIDATE" : "HR";

  // 1. First-time Google onboarding enforcement (ask first & last name)
  if (
    user &&
    user.user_metadata?.needs_onboarding === true &&
    !pathname.startsWith("/onboarding") &&
    !pathname.startsWith("/api") &&
    !pathname.startsWith("/auth")
  ) {
    const url = request.nextUrl.clone();
    url.pathname = "/onboarding";
    url.searchParams.set("next", pathname);
    return NextResponse.redirect(url);
  }

  // 2. Protected HR areas (/dashboard, /interview/...)
  const isHrProtected =
    pathname.startsWith("/dashboard") || pathname.startsWith("/interview");

  if (isHrProtected) {
    if (!user) {
      const url = request.nextUrl.clone();
      url.pathname = "/login";
      url.searchParams.set("role", "hr");
      url.searchParams.set("next", pathname);
      return NextResponse.redirect(url);
    }
    // If a signed-in candidate accesses HR areas, redirect to their candidate dashboard
    if (userRole === "CANDIDATE") {
      const url = request.nextUrl.clone();
      url.pathname = "/candidate/dashboard";
      url.search = "";
      return NextResponse.redirect(url);
    }
  }

  // 3. Protected Candidate areas (/candidate, /join) — candidate login is mandatory!
  const isCandidateProtected =
    pathname.startsWith("/candidate") || pathname.startsWith("/join");

  if (isCandidateProtected) {
    if (!user) {
      const url = request.nextUrl.clone();
      url.pathname = "/login";
      url.searchParams.set("role", "candidate");
      url.searchParams.set("next", pathname);
      return NextResponse.redirect(url);
    }
    // If a signed-in HR accesses candidate dashboard, redirect to HR dashboard
    if (userRole === "HR" && pathname.startsWith("/candidate")) {
      const url = request.nextUrl.clone();
      url.pathname = "/dashboard";
      url.search = "";
      return NextResponse.redirect(url);
    }
  }

  // 3. Auth pages (/login, /signup) for already authenticated users
  if ((pathname === "/login" || pathname === "/signup") && user) {
    const requestedRole = request.nextUrl.searchParams.get("role")?.toLowerCase();

    // If an HR user explicitly clicks / visits Candidate Login (/login?role=candidate):
    // DO NOT hijack them to /dashboard! Allow them to see Candidate Login.
    if (requestedRole === "candidate" && userRole === "HR") {
      return response;
    }

    // If a Candidate user explicitly visits Recruiter Login (/login?role=hr):
    // DO NOT hijack them to /candidate/dashboard! Allow them to see Recruiter Login.
    if (requestedRole === "hr" && userRole === "CANDIDATE") {
      return response;
    }

    // If matching active role or no role param specified, bounce to respective dashboard:
    const url = request.nextUrl.clone();
    url.pathname = userRole === "CANDIDATE" ? "/candidate/dashboard" : "/dashboard";
    url.search = "";
    return NextResponse.redirect(url);
  }

  return response;
}

export const config = {
  matcher: [
    // Run on everything except static assets.
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
