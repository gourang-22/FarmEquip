import { cookies } from "next/headers";
import { readDemo, demoCookie } from "./demo";
import { database } from "./supabase";
import { roleSchema } from "./validation";
export async function identity() {
  const role = readDemo((await cookies()).get(demoCookie)?.value);
  if (role)
    return {
      role,
      name: "Demo " + (role === "farmer" ? "farmer" : "owner"),
      demo: true,
    };
  const db = await database();
  if (!db) return null;
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) return null;
  const { data } = await db
    .from("profiles")
    .select("role,full_name")
    .eq("id", user.id)
    .single();
  const permitted = roleSchema.safeParse(data?.role);
  return permitted.success
    ? { role: permitted.data, name: String(data?.full_name), demo: false }
    : null;
}
