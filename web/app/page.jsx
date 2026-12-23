import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { accountsEnabled } from "../lib/config.mjs";
import Mark from "./mark";

export default async function Home() {
  const enabled = accountsEnabled();
  if (enabled && (await auth()).userId) redirect("/dashboard");
  return <main className="welcome">
    <section className="hero">
      <Mark/>
      <h1>Data Detective</h1>
      <p>Find missing values, duplicates and unusual patterns in your CSV.</p>
      {enabled && <p className="links"><a href="/sign-up">Sign up</a> or <a href="/sign-in">sign in</a> to save your findings.</p>}
      <nav className="choices">
        <a href="/dashboard">{enabled ? "Continue as guest" : "Open dashboard"} <span>↗</span></a>
        <a href="/analyzer.html" download="Data-Detective.html">Download offline app</a>
      </nav>
      <small>CSV files stay in your browser.</small>
    </section>
  </main>;
}
