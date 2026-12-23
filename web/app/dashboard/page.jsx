import { auth } from "@clerk/nextjs/server";
import { accountsEnabled, storageEnabled } from "../../lib/config.mjs";
import Workspace from "./workspace";

export default async function Dashboard() {
  const enabled = accountsEnabled();
  const userId = enabled ? (await auth()).userId : null;
  return <Workspace key={userId || "guest"} enabled={enabled} signedIn={!!userId} storage={storageEnabled()}/>;
}
