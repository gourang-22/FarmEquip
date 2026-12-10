import { PGlite } from "@electric-sql/pglite";
import postgres from "postgres";
import { readFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { readDemo } from "../demo";
export const schemaFiles = [
  "demo/bootstrap.sql",
  "supabase/migrations/202612070001_profiles.sql",
  "supabase/migrations/202612070002_farmer_market.sql",
  "supabase/migrations/202612070003_farmer_api.sql",
  "demo/fixtures.sql",
];
export async function initialize(db: PGlite) {
  if (
    (
      await db.query<{ ready: boolean }>(
        "select to_regclass('farm.demo_sessions') is not null as ready",
      )
    ).rows[0].ready
  ) {
    await installOwner(db);
    return;
  }
  await db.transaction(async (tx) => {
    for (const file of schemaFiles) {
      const sql = await readFile(path.join(process.cwd(), file), "utf8");
      // The embedded bootstrap is one transaction across all migrations.
      await tx.exec(sql.replace(/^begin;\s*/i, "").replace(/commit;\s*$/i, ""));
    }
  });
  await installOwner(db);
}
async function installOwner(db: PGlite) {
  if (
    !(
      await db.query<{ ready: boolean }>(
        "select to_regclass('farm.business') is not null ready",
      )
    ).rows[0].ready
  ) {
    await db.transaction(async (tx) => {
      await tx.exec(
        await readFile(path.join(process.cwd(), "demo/owner.sql"), "utf8"),
      );
    });
  }
}
const runtime = globalThis as typeof globalThis & {
  farmEmbedded?: Promise<PGlite>;
  farmRemote?: ReturnType<typeof postgres>;
};
async function embedded() {
  if (process.env.VERCEL) throw new Error("Demo database is not configured");
  const dir = process.env.FARMEQUIP_DEMO_DIR || ".farm-demo";
  await mkdir(dir, { recursive: true });
  const db = await PGlite.create(dir);
  await initialize(db);
  return db;
}
export async function demoRpc(
  token: string,
  action: string | null,
  p: unknown,
  mode: "farmer" | "owner" | "asset" = "farmer",
) {
  const role = readDemo(token);
  if (!role || (mode !== "asset" && role !== mode))
    throw new Error("Demo role required");
  const [, expires, raw] = token.split(".");
  const f = raw.replace(
    /^(........)(....)(....)(....)(............)$/,
    "$1-$2-$3-$4-$5",
  );
  const query =
    mode === "asset"
      ? "select public.demo_asset_read($1::uuid) as result"
      : mode === "owner"
        ? action
          ? "select public.demo_owner_change($1,$2::text::jsonb) as result"
          : "select public.demo_owner_workspace() as result"
        : action
          ? "select public.farmer_change($1,$2::text::jsonb) as result"
          : "select public.demo_farmer_workspace($1::text::jsonb) as result";
  const payload = JSON.stringify(p ?? {});
  const values =
    mode === "asset"
      ? [String(p)]
      : mode === "owner" && !action
        ? []
        : action
          ? [action, payload]
          : [payload];
  const url = process.env.FARMEQUIP_DEMO_DATABASE_URL;
  if (url) {
    const sql = (runtime.farmRemote ??= postgres(url, {
      max: 3,
      prepare: false,
      fetch_types: false,
    }));
    return sql.begin(async (tx) => {
      await tx.unsafe(
        "select farm.init_demo($1,to_timestamp($2::double precision/1000))",
        [f, expires],
      );
      await tx.unsafe("select farm.prepare_owner($1)", [f]);
      await tx.unsafe(
        "select set_config('request.jwt.claim.sub',$1::text,true),set_config('farm.demo_role',$2,true),set_config('farm.demo_day',coalesce((select demo_day::text from farm.business where scope=$1::uuid),''),true)",
        [f, role],
      );
      await tx.unsafe("set local role authenticated");
      return (await tx.unsafe(query, values))[0].result;
    });
  }
  const db = await (runtime.farmEmbedded ??= embedded().catch((error) => {
    delete runtime.farmEmbedded;
    throw error;
  }));
  return db.transaction(async (tx) => {
    await tx.query(
      "select farm.init_demo($1,to_timestamp($2::double precision/1000))",
      [f, expires],
    );
    await tx.query("select farm.prepare_owner($1)", [f]);
    await tx.query(
      "select set_config('request.jwt.claim.sub',$1::text,true),set_config('farm.demo_role',$2,true),set_config('farm.demo_day',coalesce((select demo_day::text from farm.business where scope=$1::uuid),''),true)",
      [f, role],
    );
    await tx.exec("set local role authenticated");
    return (await tx.query<{ result: unknown }>(query, values)).rows[0].result;
  });
}
