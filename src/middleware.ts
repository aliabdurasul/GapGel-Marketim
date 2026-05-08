import { NextRequest, NextResponse } from "next/server";
import { updateSession } from "@/lib/supabase/middleware";
import { USER_ROLES, ROLE_DEFAULT_ROUTES, type UserRole } from "@/lib/constants";

// Routes that skip auth entirely
const PUBLIC_PATHS = ["/", /^\/stores(\/.*)?$/];
const AUTH_PATHS = ["/login", "/verify"];
const HEALTH_PATHS = ["/api/health"];

function isMatch(pathname: string, matchers: (string | RegExp)[]): boolean {
  return matchers.some((m) =>
    typeof m === "string" ? pathname === m || pathname.startsWith(m + "/") : m.test(pathname)
  );
}

export async function middleware(request: NextRequest) {
  const pathname = request.nextUrl.pathname;

  // Pass health checks through
  if (HEALTH_PATHS.some((p) => pathname.startsWith(p))) {
    return NextResponse.next();
  }

  const { supabaseResponse, user } = await updateSession(request);

  // Unauthenticated user hitting protected route → login
  if (!user) {
    const isPublic = isMatch(pathname, PUBLIC_PATHS);
    const isAuth = AUTH_PATHS.some((p) => pathname.startsWith(p));
    if (!isPublic && !isAuth) {
      const url = request.nextUrl.clone();
      url.pathname = "/login";
      url.searchParams.set("next", pathname);
      return NextResponse.redirect(url);
    }
    return supabaseResponse;
  }

  // Authenticated user hitting auth pages → redirect to their portal
  if (AUTH_PATHS.some((p) => pathname.startsWith(p))) {
    // Role will be in user_metadata after profile creation trigger
    const role = (user.user_metadata?.role as UserRole) ?? USER_ROLES.CUSTOMER;
    const url = request.nextUrl.clone();
    url.pathname = ROLE_DEFAULT_ROUTES[role] ?? "/";
    return NextResponse.redirect(url);
  }

  // Role-based route guards
  const role = (user.user_metadata?.role as UserRole) ?? USER_ROLES.CUSTOMER;

  const isMerchantRoute = pathname.startsWith("/merchant");
  const isCourierRoute  = pathname.startsWith("/courier");
  const isAdminRoute    = pathname.startsWith("/admin");
  const isApiMerchant   = pathname.startsWith("/api/merchant");
  const isApiCourier    = pathname.startsWith("/api/courier");
  const isApiAdmin      = pathname.startsWith("/api/admin");

  const isMerchant = [
    USER_ROLES.MERCHANT_OWNER,
    USER_ROLES.MERCHANT_MANAGER,
    USER_ROLES.MERCHANT_STAFF,
  ].includes(role as typeof USER_ROLES.MERCHANT_OWNER);

  const isAdmin = role === USER_ROLES.ADMIN || role === USER_ROLES.SUPER_ADMIN;
  const isCourier = role === USER_ROLES.COURIER;

  if ((isMerchantRoute || isApiMerchant) && !isMerchant && !isAdmin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  if ((isCourierRoute || isApiCourier) && !isCourier && !isAdmin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  if ((isAdminRoute || isApiAdmin) && !isAdmin) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  // Inject tenant header for merchant routes (from URL segment)
  const merchantMatch = pathname.match(/^\/(?:api\/)?merchant\/([^/]+)/);
  if (merchantMatch) {
    supabaseResponse.headers.set("x-tenant-id", merchantMatch[1]);
  }

  // Inject user role header for API routes
  supabaseResponse.headers.set("x-user-role", role);
  supabaseResponse.headers.set("x-user-id", user.id);

  return supabaseResponse;
}

export const config = {
  matcher: [
    /*
     * Match all request paths except:
     * - _next/static (static files)
     * - _next/image (image optimization files)
     * - favicon.ico (favicon file)
     * - public folder
     */
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
