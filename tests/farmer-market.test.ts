import { test } from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { initialize } from "../src/lib/farmer/demo-store";
import { quote, cleanFilters, type Workspace } from "../src/lib/farmer/types";
test("marketplace filters, distance, comparison limit, price options and public owner projection", async () => {
  const db = new PGlite();
  try {
    await initialize(db);
    const f = "00000000-0000-4000-8000-000000000007";
    await db.query("select farm.init_demo($1,now()+interval '1 hour')", [f]);
    const owner = (
      await db.query<{ owner: string }>(
        "select owner from farm.equipment limit 1",
      )
    ).rows[0].owner;
    await db.query("select set_config('request.jwt.claim.sub',$1,false)", [f]);
    await db.exec("set role authenticated");
    async function read(p: unknown) {
      return (
        await db.query<{ w: Workspace }>(
          "select public.farmer_workspace($1::jsonb) w",
          [JSON.stringify(p)],
        )
      ).rows[0].w;
    }
    async function update(action: string, p: unknown) {
      return db.query("select public.farmer_change($1,$2::jsonb)", [
        action,
        JSON.stringify(p),
      ]);
    }
    const s = await read({
      search: {
        q: "4WD",
        category: "tractors",
        location: "Pune",
        rating: "4",
        delivery: "yes",
        max: "2300",
        sort: "low",
      },
    });
    assert.ok(s.results.count > 0);
    assert.ok(
      s.results.items.every(
        (e) => e.specs.Drive === "4WD" && e.delivery !== null,
      ),
    );
    assert.deepEqual(
      s.results.items.map((e) => e.rate),
      s.results.items.map((e) => e.rate).sort((a, b) => a - b),
    );
    const base = await read({ search: { sort: "high" } });
    const items = base.results.items;
    assert.equal(items.length, 12);
    assert.ok(items[0].rate >= items[11].rate);
    for (const e of items.slice(0, 3))
      await update("compare", { id: e.id, on: true });
    await assert.rejects(
      update("compare", { id: items[3].id, on: true }),
      /up to three/,
    );
    for (const on of [true, true])
      await update("saved", { id: items[0].id, on });
    const d = (await read({ id: s.results.items[0].id })).detail!;
    assert.equal(d.images.length, 2);
    assert.ok(d.distance != null);
    assert.equal("phone" in d, false);
    assert.equal("email" in d, false);
    assert.equal("demo_scope" in d, false);
    const day = d.calendar[0].day;
    await assert.rejects(
      update("request", { id: d.id, start: day, end: day }),
      /unavailable/,
    );
    const available = await read({
      search: { q: d.model, start: day, end: day },
    });
    assert.ok(!available.results.items.some((e) => e.id === d.id));
    const price = quote(d, "2030-01-01", "2030-01-03", true, true)!;
    assert.equal(price.days, 3);
    assert.equal(
      price.total,
      3 * d.rate +
        (d.delivery ?? 0) +
        3 * (d.operator ?? 0) +
        d.deposit +
        d.fee,
    );
    assert.equal(quote(d, "2030-01-03", "2030-01-01", false, false), null);
    await update("clear_compare", {});
    assert.equal(
      (await read({})).selected.filter((s) => s.kind === "compare").length,
      0,
    );
    await db.query("select set_config('request.jwt.claim.sub',$1,false)", [
      owner,
    ]);
    await assert.rejects(read({}), /Farmer sign-in required/);
    assert.deepEqual(
      cleanFilters({ page: "-1", start: "2025-02-31", q: "pump", max: "oops" }),
      { q: "pump" },
    );
  } finally {
    await db.close();
  }
});
