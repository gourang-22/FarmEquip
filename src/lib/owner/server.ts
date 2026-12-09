import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { readDemo, demoCookie } from "../demo";
import { database } from "../supabase";
import { identity } from "../identity";
import { demoRpc } from "../farmer/demo-store";
import type { OwnerData } from "./model";
export async function ownerAccess() {
  const actor = await identity();
  if (!actor) redirect("/login?role=owner");
  if (actor.role !== "owner") redirect("/farmer/dashboard");
  return actor;
}
export async function ownerRpc(action: string | null, p: unknown = {}) {
  const token = (await cookies()).get(demoCookie)?.value;
  if (token && readDemo(token) === "owner")
    return demoRpc(token, action, p, "owner");
  if (token && readDemo(token)) throw new Error("Owner sign-in required");
  const db = await database();
  if (!db) throw new Error("Owner sign-in required");
  const { data, error } = action
    ? await db.rpc("owner_change", { action, p })
    : await db.rpc("owner_workspace");
  if (error) throw new Error(error.message);
  return data;
}
export async function ownerWorkspace() {
  return (await ownerRpc(null)) as OwnerData;
}
