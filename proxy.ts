import { NextRequest, NextResponse } from "next/server";

import { updateSession } from "@/utils/supabase/proxy";
import { hasSupabaseConfig } from "@/utils/supabase/config";
import { demoParcels, demoParcelsEnabled } from "@/utils/demo-parcels";

export async function proxy(request: NextRequest) {
  const pathname = request.nextUrl.pathname;

  if (!hasSupabaseConfig()) {
    return NextResponse.next();
  }

  const publicRoutes = [
    "/",
    "/login",
    "/register",
    "/verify",
    "/shipping",
    "/Tracking",
  ];
  const isPublicRoute = publicRoutes.some((route) =>
    route === "/"
      ? pathname === "/"
      : pathname === route || pathname.startsWith(`${route}/`),
  );
  const isDemoRoute = demoParcelsEnabled && (
    pathname === "/dashboard" ||
    demoParcels.some((parcel) =>
      pathname.toUpperCase() === `/PARCELS/${parcel.tracking_number.toUpperCase()}`,
    )
  );
  const signedInRedirect =
    pathname === "/" && !request.nextUrl.searchParams.has("home")
      ? "/dashboard"
      : undefined;

  let signedOutRedirect: string | undefined;
  if (!isPublicRoute && !isDemoRoute) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("next", `${pathname}${request.nextUrl.search}`);
    signedOutRedirect = `${loginUrl.pathname}${loginUrl.search}`;
  }

  return await updateSession(request, signedInRedirect, signedOutRedirect);
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|_next/webpack-hmr|favicon.ico|models/(?:plop-parcel|Plop-Orange|plane)\\.glb$|models/delivery-(?:journey|van)\\.mp4$|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
