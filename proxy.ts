import { NextRequest, NextResponse } from "next/server";

import { updateSession } from "@/utils/supabase/proxy";
import { hasSupabaseConfig } from "@/utils/supabase/config";

export async function proxy(request: NextRequest) {
  const pathname = request.nextUrl.pathname;

  if (!hasSupabaseConfig()) {
    return NextResponse.next();
  }

  // Signed-in users land on the dashboard unless they explicitly ask for the home page.
  if (pathname === "/" && !request.nextUrl.searchParams.has("home")) {
    return await updateSession(request, "/dashboard");
  }

  // Public pages
  const publicRoutes = [
    "/",
    "/login",
    "/register",
    "/verify",
  ];

  // Let visitors access public pages without authentication redirects.
  if (publicRoutes.includes(pathname)) {
    return NextResponse.next();
  }

  // Keep Supabase session and authentication handling
  // for the remaining routes.
  return await updateSession(request);
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|_next/webpack-hmr|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
