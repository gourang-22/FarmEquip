import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { demoCookie, readDemo } from "../demo";
import { database } from "../supabase";
import { identity } from "../identity";
import { demoRpc } from "./demo-store";
import type { Workspace } from "./types";
export async function farmerAccess() {
  const user = await identity();
  if (!user) redirect("/login?role=farmer");
  if (user.role !== "farmer") redirect("/owner/dashboard");
  return user;
}
export async function farmerRpc(action: string | null, p: unknown) {
  const token = (await cookies()).get(demoCookie)?.value;
  if (token && readDemo(token) === "farmer") return demoRpc(token, action, p);
  if (token && readDemo(token)) throw new Error("Farmer sign-in required");
  const db = await database();
  if (!db) throw new Error("Farmer sign-in required");
  const { data, error } = action
    ? await db.rpc("farmer_change", { action, p })
    : await db.rpc("farmer_workspace", { p });
  if (error) throw new Error(error.message);
  return data;
}
export async function workspace(p: unknown) {
  return (await farmerRpc(null, p)) as Workspace;
}
