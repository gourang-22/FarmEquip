import test from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { initialize } from "../src/lib/farmer/demo-store";
import type { Workspace } from "../src/lib/farmer/types";
test("farmer database enforces prices, visibility, eligibility, and exclusive calendar days", async () => {
  const db = new PGlite();
  try {
    await initialize(db);
    const a = "00000000-0000-4000-8000-000000000001",
      b = "00000000-0000-4000-8000-000000000002";
    for (const id of [a, b])
      await db.query("select farm.init_demo($1,now()+interval '1 hour')", [id]);
    const as = async (f: string) => {
      await db.exec("reset role");
      await db.query("select set_config('request.jwt.claim.sub',$1,false)", [
        f,
      ]);
      await db.exec("set role authenticated");
    };
    async function read(p: unknown = {}): Promise<Workspace> {
      return (
        await db.query<{ v: Workspace }>(
          "select public.farmer_workspace($1::jsonb) v",
          [JSON.stringify(p)],
        )
      ).rows[0].v;
    }
    async function change(action: string, p: unknown) {
      return (
        await db.query<{ v: { booking: string } }>(
          "select public.farmer_change($1,$2::jsonb) v",
          [action, JSON.stringify(p)],
        )
      ).rows[0].v;
    }
    await as(a);
    const w = await read({ search: {} });
    assert.equal(w.results.count, 36);
    assert.equal(w.bookings.length, 5);
    const e = w.results.items[0];
    const params = { id: e.id, start: w.today, end: w.today };
    await assert.rejects(
      db.query("select * from farm.bookings"),
      /permission denied/,
    );
    await assert.rejects(
      change("request", { ...params, start: "2000-01-01" }),
      /future rental/,
    );
    const free = w.results.items.find((i) => i.available)!;
    params.id = free.id;
    await assert.rejects(
      change("request", { ...params, estimate: 1 }),
      /Pricing changed/,
    );
    const { booking } = await change("request", { ...params, total: 1 });
    const row = (await read()).bookings.find((x) => x.id === booking)!;
    assert.equal(row.price.rental, free.rate);
    assert.equal(row.status, "Pending");
    await assert.rejects(change("request", params), /already exists/);
    await assert.rejects(
      change("review", { id: booking, rating: 5 }),
      /completed rental/,
    );
    const completed = w.bookings.find((x) => x.status === "Completed")!;
    await change("review", { id: completed.id, rating: 4 });
    await assert.rejects(
      change("review", { id: completed.id, rating: 4 }),
      /already exists/,
    );
    await as(b);
    assert.equal((await read({ id: e.id })).detail, null);
    assert.ok(!(await read()).bookings.some((x) => x.id === booking));
    await assert.rejects(change("cancel", { id: booking }), /unavailable/);
    await assert.rejects(change("saved", { id: e.id }), /unavailable/);
    await as(a);
    await change("cancel", { id: booking });
    assert.equal(
      (await read()).bookings.find((x) => x.id === booking)?.status,
      "Cancelled",
    );
    await assert.rejects(change("cancel", { id: booking }), /pending/);
    const replacement = (await change("request", params)).booking;
    await db.exec("reset role");
    await db.query("update farm.bookings set status='Accepted' where id=$1", [
      replacement,
    ]);
    await assert.rejects(
      db.query(
        "insert into farm.bookings(item,farmer,starts,ends,status,delivery,operator,price) select item,$2,starts,ends,'Accepted',false,false,price from farm.bookings where id=$1",
        [replacement, b],
      ),
      /duplicate key/,
    );
    await db.exec("set role anon");
    await assert.rejects(read(), /permission denied/);
  } finally {
    await db.close();
  }
});
