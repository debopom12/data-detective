import { clerkMiddleware } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { accountsEnabled } from "./lib/config.mjs";

const withClerk = clerkMiddleware();
export default function proxy(req, event) {
  return accountsEnabled() ? withClerk(req, event) : NextResponse.next();
}
export const config = { matcher: ["/", "/dashboard", "/api/:path*", "/sign-in/:path*", "/sign-up/:path*"] };
