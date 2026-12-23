import { SignIn } from "@clerk/nextjs";
import { redirect } from "next/navigation";
import { accountsEnabled } from "../../../lib/config.mjs";
export default function Login(){
  if(!accountsEnabled()) redirect("/");
  return <main className="welcome"><SignIn routing="path" path="/sign-in"/></main>;
}
