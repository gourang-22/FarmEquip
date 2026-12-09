import test from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { initialize } from "../src/lib/farmer/demo-store";
import {
  newForm,
  dayOffset,
  performance,
  type OwnerData,
} from "../src/lib/owner/model";
import type { Workspace } from "../src/lib/farmer/types";

test("shared owner listings, availability, rental lifecycle, earnings and reviews", async () => {
  const db = new PGlite();
  try {
    await initialize(db);
    const scope = "00000000-0000-4000-8000-000000000001";
    await db.query("select farm.init_demo($1,now()+interval '1 hour')", [
      scope,
    ]);
    await db.query("select farm.prepare_owner($1)", [scope]);
    await db.query(
      "select set_config('request.jwt.claim.sub',$1,false),set_config('farm.demo_role','owner',false)",
      [scope],
    );
    await db.exec("set role authenticated");
    const owner = async () =>
      (
        await db.query<{ v: OwnerData }>(
          "select public.demo_owner_workspace() v",
        )
      ).rows[0].v;
    const farmer = async (id: string) =>
      (
        await db.query<{ v: Workspace }>(
          "select public.demo_farmer_workspace($1) v",
          [JSON.stringify({ id })],
        )
      ).rows[0].v;
    async function change(
      role: "owner" | "farmer",
      action: string,
      p: unknown,
    ) {
      const fn = role === "owner" ? "demo_owner_change" : "farmer_change";
      return (
        await db.query<{ v: { id: string; booking: string } }>(
          "select public." + fn + "($1,$2) v",
          [action, JSON.stringify(p)],
        )
      ).rows[0].v;
    }
    const w = await owner();
    const body = {
      ...newForm(w.profile),
      name: "Test orchard tractor",
      brand: "Test",
      model: "40",
      description: "Orchard tractor",
      specs: { "Power (hp)": "40", Drive: "4WD", "Fuel type": "Diesel" },
      images: [{ src: "/images/tractors.webp", alt: "Tractor" }],
      rate: 125000,
      deposit: 50000,
    };
    const { id } = await change("owner", "listing", { body });
    assert.equal((await farmer(id)).detail?.rate, 125000);
    body.rate = 165000;
    await change("owner", "listing", { id, body });
    assert.equal((await farmer(id)).detail?.rate, 165000);
    const start = dayOffset(w.today, 30),
      end = dayOffset(start, 1);
    const dates = { id, start, end };
    await change("owner", "block", dates);
    await assert.rejects(change("farmer", "request", dates));
    await change("owner", "unblock", dates);
    const { booking } = await change("farmer", "request", dates);
    await assert.rejects(change("farmer", "request", dates));
    const overlap = (
      await change("farmer", "request", { ...dates, end: dayOffset(end, 1) })
    ).booking;
    const trans = (id: string, status: string, simulate = false) =>
      change("owner", "transition", { id, status, simulate });
    await trans(booking, "Accepted");
    assert.equal(
      (await farmer(id)).bookings.find((b) => b.id === booking)?.status,
      "Accepted",
    );
    await assert.rejects(trans(overlap, "Accepted"), /conflict/);
    await assert.rejects(change("owner", "block", dates), /reserved/);
    await trans(overlap, "Declined");
    await trans(booking, "Active", true);
    await trans(booking, "Completed", true);
    await change("farmer", "review", {
      id: booking,
      rating: 5,
      body: "Good field work",
    });
    const final = await owner();
    assert.equal(
      final.bookings.find((b) => b.id === booking)?.review?.rating,
      5,
    );
    assert.ok(
      final.notifications.some(
        (n) => n.booking === booking && n.event === "New equipment review",
      ),
    );
    const metrics = performance(final, start, end, id);
    assert.equal(metrics.total, 330000);
    assert.equal(metrics.rows[0].rented, 2);
    assert.equal(metrics.rows[0].util, 100);
    await change("owner", "listing", { id, body: { ...body, rate: 200000 } });
    assert.equal(performance(await owner(), start, end, id).total, 330000);
    await change("owner", "status", { id, status: "Paused" });
    assert.equal((await farmer(id)).detail, null);
    const asset = await change("owner", "asset", { data: "YWJj" });
    const readAsset = async () =>
      (
        await db.query<{ v: string | null }>(
          "select public.demo_asset_read($1) v",
          [asset.id],
        )
      ).rows[0].v;
    assert.equal(await readAsset(), "YWJj");
    const secondScope = "00000000-0000-4000-8000-000000000002";
    await db.exec("reset role");
    await db.query("select farm.init_demo($1, now()+interval '1 hour')", [
      secondScope,
    ]);
    await db.query("select farm.prepare_owner($1)", [secondScope]);
    await db.query("select set_config('request.jwt.claim.sub',$1,false)", [
      secondScope,
    ]);
    await db.exec("set role authenticated");
    assert.equal(await readAsset(), null);
    await assert.rejects(
      change("owner", "status", { id, status: "Published" }),
      /unavailable/,
    );
    await db.query("select set_config('farm.demo_role','farmer',false)");
    await assert.rejects(owner(), /Owner demo required/);
  } finally {
    await db.close();
  }
});
