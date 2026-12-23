import { ClerkProvider } from "@clerk/nextjs";
import { accountsEnabled } from "../lib/config.mjs";
import "./globals.css";

export const dynamic = "force-dynamic";
export const metadata = {title:"Data Detective", description:"Investigate CSV files in your browser."};
export default function RootLayout({children}) {
  return <html lang="en"><body>{accountsEnabled() ?
    <ClerkProvider signInUrl="/sign-in" signUpUrl="/sign-up" afterSignOutUrl="/"
      signInFallbackRedirectUrl="/dashboard" signUpFallbackRedirectUrl="/dashboard"
      appearance={{variables:{colorPrimary:"#11715f",borderRadius:"12px"}}}>
      {children}
    </ClerkProvider> : children}</body></html>;
}
