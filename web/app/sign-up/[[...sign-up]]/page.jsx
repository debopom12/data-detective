import { SignUp } from "@clerk/nextjs";
import { redirect } from "next/navigation";
import { accountsEnabled } from "../../../lib/config.mjs";
export default function Register(){
  if(!accountsEnabled()) redirect("/");
  return <main className="welcome"><SignUp routing="path" path="/sign-up"/></main>;
}
