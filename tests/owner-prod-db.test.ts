import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { newForm, dayOffset, performance, type OwnerData } from "../src/lib/owner/model";
import type { Workspace } from "../src/lib/farmer/types";

const migrationFiles = [
  "supabase/migrations/202612070001_profiles.sql",
  "supabase/migrations/202612070002_farmer_market.sql",
  "supabase/migrations/202612070003_farmer_api.sql",
  "supabase/migrations/202612090001_owner_portal.sql",
  "supabase/migrations/202612090002_owner_api.sql",
  "supabase/migrations/202612090003_equipment_storage.sql",
  "supabase/migrations/202612090004_booking_contact_sharing.sql",
];

test("production owner migrations, storage policies, cross-owner isolation, and farmer compatibility", async () => {
  const db = new PGlite();
  try {
    await db.exec(`
      create role anon;
      create role authenticated;
      create schema auth;
      create table auth.users(id uuid primary key, email text, raw_user_meta_data jsonb);
      create function auth.uid() returns uuid language sql stable as $$
        select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
      $$;
      grant usage on schema auth to authenticated;

      create schema storage;
      create table storage.buckets(
        id text primary key,
        name text not null,
        public boolean not null default false,
        file_size_limit bigint,
        allowed_mime_types text[]
      );
      create table storage.objects(
        id uuid primary key default gen_random_uuid(),
        bucket_id text not null,
        name text not null
      );
      alter table storage.objects enable row level security;
      create function storage.foldername(name text) returns text[]
      language sql immutable as $$
        select string_to_array(regexp_replace(name, '/[^/]+$', ''), '/')
      $$;
      grant usage on schema storage to authenticated;
      grant select, insert, update, delete on storage.objects to authenticated;
    `);

    for (const file of migrationFiles) {
      await db.exec(await readFile(file, "utf8"));
    }

    const bucket = (
      await db.query<{
        id: string;
        public: boolean;
        file_size_limit: number;
        allowed_mime_types: string[];
      }>("select id, public, file_size_limit::int, allowed_mime_types from storage.buckets where id='equipment-images'")
    ).rows[0];
    assert.deepEqual(bucket, {
      id: "equipment-images",
      public: true,
      file_size_limit: 4194304,
      allowed_mime_types: ["image/webp"],
    });

    const owner1 = "00000000-0000-4000-8000-000000000011";
    const owner2 = "00000000-0000-4000-8000-000000000012";
    const farmer = "00000000-0000-4000-8000-000000000021";
    const farmer2 = "00000000-0000-4000-8000-000000000022";

    await db.query("insert into auth.users values($1,$2,$3)", [
      owner1,
      "owner1@example.test",
      JSON.stringify({ full_name: "Kisan Owner One", role: "owner" }),
    ]);
    await db.query("insert into auth.users values($1,$2,$3)", [
      owner2,
      "owner2@example.test",
      JSON.stringify({ full_name: "Kisan Owner Two", role: "owner" }),
    ]);
    await db.query("insert into auth.users values($1,$2,$3)", [
      farmer,
      "farmer@example.test",
      JSON.stringify({ full_name: "Raju Farmer", role: "farmer" }),
    ]);
    await db.query("insert into auth.users values($1,$2,$3)", [
      farmer2,
      "farmer2@example.test",
      JSON.stringify({ full_name: "Seema Farmer", role: "farmer" }),
    ]);

    const as = async (uid: string | null) => {
      await db.exec("reset role");
      if (!uid) {
        await db.exec("set role anon");
        return;
      }
      await db.query("select set_config('request.jwt.claim.sub', $1, false)", [uid]);
      await db.exec("set role authenticated");
    };

    await as(null);
    await assert.rejects(db.query("select public.owner_workspace()"), /permission denied/);
    await assert.rejects(db.query("select * from farm.business"), /permission denied/);

    await as(farmer);
    await assert.rejects(db.query("select public.owner_workspace()"), /Owner sign-in required/);

    await as(owner1);
    await assert.rejects(db.query("select public.farmer_workspace()"), /Farmer sign-in required/);

    const readOwner = async () =>
      (await db.query<{ v: OwnerData }>("select public.owner_workspace() v")).rows[0].v;
    const changeOwner = async (action: string, p: unknown) =>
      (
        await db.query<{ v: { id: string | null } }>(
          "select public.owner_change($1, $2::jsonb) v",
          [action, JSON.stringify(p)],
        )
      ).rows[0].v;
    const readFarmer = async (p: unknown = {}) =>
      (
        await db.query<{ v: Workspace }>(
          "select public.farmer_workspace($1::jsonb) v",
          [JSON.stringify(p)],
        )
      ).rows[0].v;
    const changeFarmer = async (action: string, p: unknown) =>
      (
        await db.query<{ v: { booking: string | null } }>(
          "select public.farmer_change($1, $2::jsonb) v",
          [action, JSON.stringify(p)],
        )
      ).rows[0].v;

    const initialOwner = await readOwner();
    assert.equal(initialOwner.profile.business, "Kisan Owner One");
    assert.equal(initialOwner.profile.email, "owner1@example.test");
    assert.equal(initialOwner.items.length, 0);

    await changeOwner("profile", {
      name: "Kisan Owner One",
      business: "Baramati Agri Rentals",
      area: "Baramati, Pune",
      description: "Well-maintained tractors",
      email: "desk@baramati.test",
      phone: "9876543210",
      village: "Baramati",
      taluka: "Baramati",
      district: "Pune",
      state: "Maharashtra",
      delivery_note: "Morning drop-off",
      language: "en",
      notify: true,
    });

    const photoId = "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa";
    const validPhoto =
      "https://aqmoelumypduysxukvdg.supabase.co/storage/v1/object/public/equipment-images/" +
      owner1 +
      "/" +
      photoId +
      ".webp";
    const otherOwnerPhoto =
      "https://aqmoelumypduysxukvdg.supabase.co/storage/v1/object/public/equipment-images/" +
      owner2 +
      "/" +
      photoId +
      ".webp";

    const draftForm = {
      ...newForm((await readOwner()).profile),
      name: "Swaraj 744 FE",
      brand: "Swaraj",
      model: "744 FE",
      description: "48 HP tractor for ploughing and haulage",
      specs: { "Power (hp)": "48", Drive: "2WD", "Fuel type": "Diesel" },
      rate: 180000,
      deposit: 50000,
      delivery: 25000,
      pickup: false,
      min_days: 2,
      lat: "18.151",
      lng: "74.578",
      radius: "30",
      village: "Baramati",
      taluka: "Baramati",
      district: "Pune",
      state: "Maharashtra",
    };

    await changeOwner("draft", { slot: "new", body: { form: draftForm, step: 3 } });
    assert.equal((await readOwner()).drafts.new.step, 3);

    await assert.rejects(
      changeOwner("listing", {
        body: { ...draftForm, images: [{ src: "https://evil.example/p.webp", alt: "Bad" }] },
      }),
      /Photo unavailable/,
    );
    await assert.rejects(
      changeOwner("listing", {
        body: { ...draftForm, images: [{ src: otherOwnerPhoto, alt: "Other" }] },
      }),
      /Photo unavailable/,
    );

    const { id: itemId } = await changeOwner("listing", {
      body: { ...draftForm, images: [{ src: validPhoto, alt: "Swaraj 744 FE" }] },
    });
    assert.ok(itemId);
    assert.equal((await readOwner()).drafts.new, undefined);

    await db.exec("reset role");
    assert.equal(
      (
        await db.query<{ ok: boolean }>(
          "select farm.is_published_image($1) ok",
          [owner1 + "/" + photoId + ".webp"],
        )
      ).rows[0].ok,
      true,
    );

    // Storage RLS policy verification
    const unpubPath = owner1 + "/bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb.webp";
    const pubPath = owner1 + "/" + photoId + ".webp";
    await as(owner1);
    await db.query("insert into storage.objects(bucket_id, name) values('equipment-images', $1), ('equipment-images', $2)", [pubPath, unpubPath]);
    await assert.rejects(
      db.query("insert into storage.objects(bucket_id, name) values('equipment-images', $1)", [owner2 + "/x.webp"]),
      /row-level security/,
    );
    await as(farmer);
    await assert.rejects(
      db.query("insert into storage.objects(bucket_id, name) values('equipment-images', $1)", [farmer + "/x.webp"]),
      /row-level security/,
    );
    const farmerVisible = (await db.query<{ name: string }>("select name from storage.objects")).rows.map((r) => r.name);
    assert.deepEqual(farmerVisible, [pubPath]);
    await as(owner2);
    const o2Deleted = (await db.query("delete from storage.objects where name=$1 returning name", [pubPath])).rows;
    assert.equal(o2Deleted.length, 0);
    await as(owner1);
    const o1Deleted = (await db.query("delete from storage.objects where name=$1 returning name", [unpubPath])).rows;
    assert.equal(o1Deleted.length, 1);

    await as(owner2);
    assert.equal((await readOwner()).items.length, 0);
    await assert.rejects(
      changeOwner("status", { id: itemId, status: "Paused" }),
      /Listing unavailable/,
    );

    await as(farmer);
    const market = await readFarmer({ search: { q: "Swaraj" } });
    assert.equal(market.results.count, 1);
    const detail = (await readFarmer({ id: itemId })).detail!;
    assert.equal(detail.min_days, 2);
    assert.equal(detail.pickup, false);
    assert.equal(detail.radius, 30);
    assert.equal(detail.images[0].src, validPhoto);

    const futureStart = dayOffset(market.today, 5);
    const futureEnd = dayOffset(futureStart, 1);

    await assert.rejects(
      changeFarmer("request", {
        id: itemId,
        start: futureStart,
        end: futureStart,
        delivery: true,
        operator: false,
      }),
      /minimum/,
    );
    await assert.rejects(
      changeFarmer("request", {
        id: itemId,
        start: futureStart,
        end: futureEnd,
        delivery: false,
        operator: false,
      }),
      /Pickup is unavailable/,
    );
    await assert.rejects(
      changeFarmer("request", {
        id: itemId,
        start: futureStart,
        end: futureEnd,
        delivery: true,
        operator: false,
      }),
      /service radius/,
    );

    await changeFarmer("profile", {
      name: "Raju Farmer",
      language: "en",
      phone: "9123456789",
      village: "Baramati",
      district: "Pune",
      lat: "18.160",
      lng: "74.580",
    });

    // Marketplace detail never leaks owner contact info
    assert.equal("phone" in detail, false);
    assert.equal("email" in detail, false);

    const { booking: futureBooking } = await changeFarmer("request", {
      id: itemId,
      start: futureStart,
      end: futureEnd,
      delivery: true,
      operator: false,
      notes: "Need at 7 AM",
    });
    assert.ok(futureBooking);

    // Pending booking hides owner contact from farmer
    const pendingFarmerView = (await readFarmer()).bookings.find((b) => b.id === futureBooking)!;
    assert.equal(pendingFarmerView.contact, null);

    // Second farmer submits an overlapping request on the same dates
    await as(farmer2);
    await changeFarmer("profile", {
      name: "Seema Farmer",
      language: "en",
      phone: "9999988888",
      village: "Baramati",
      lat: "18.155",
      lng: "74.579",
    });
    const { booking: overlapBooking } = await changeFarmer("request", {
      id: itemId,
      start: futureStart,
      end: dayOffset(futureEnd, 1),
      delivery: true,
      operator: false,
    });
    assert.ok(overlapBooking);
    // Unrelated farmer cannot see farmer1's booking
    assert.ok(!(await readFarmer()).bookings.some((b) => b.id === futureBooking));

    await as(owner1);
    const afterReq = await readOwner();
    assert.ok(
      afterReq.notifications.some(
        (n) => n.booking === futureBooking && n.event === "Request received",
      ),
    );
    // Pending booking hides farmer contact from owner
    assert.equal(afterReq.bookings.find((b) => b.id === futureBooking)?.contact, null);

    // Accepting futureBooking unlocks authorized contact sharing and blocks overlapping acceptance
    await changeOwner("transition", { id: futureBooking, status: "Accepted" });
    const acceptedOwnerView = (await readOwner()).bookings.find((b) => b.id === futureBooking)!;
    assert.equal(acceptedOwnerView.contact?.phone, "9123456789");
    assert.equal(acceptedOwnerView.contact?.email, "farmer@example.test");
    await assert.rejects(
      changeOwner("transition", { id: overlapBooking, status: "Accepted" }),
      /conflict/,
    );
    await changeOwner("transition", {
      id: overlapBooking,
      status: "Declined",
      reason: "Already reserved",
    });
    assert.equal(
      (await readOwner()).bookings.find((b) => b.id === overlapBooking)?.contact,
      null,
    );

    await as(farmer);
    const acceptedFarmerView = (await readFarmer()).bookings.find((b) => b.id === futureBooking)!;
    assert.equal(acceptedFarmerView.contact?.phone, "9876543210");
    assert.equal(acceptedFarmerView.contact?.email, "desk@baramati.test");
    assert.equal(acceptedFarmerView.contact?.delivery_note, "Morning drop-off");

    await as(farmer2);
    const declinedFarmer2 = (await readFarmer()).bookings.find((b) => b.id === overlapBooking)!;
    assert.equal(declinedFarmer2.status, "Declined");
    assert.equal(declinedFarmer2.decision_note, "Already reserved");
    assert.equal(declinedFarmer2.contact, null);

    // Farmer cancels a pending request and owner receives cancellation notice
    const { booking: cancelTarget } = await changeFarmer("request", {
      id: itemId,
      start: dayOffset(futureEnd, 5),
      end: dayOffset(futureEnd, 6),
      delivery: true,
      operator: false,
    });
    await changeFarmer("cancel", { id: cancelTarget });

    await as(owner1);
    assert.ok(
      (await readOwner()).notifications.some(
        (n) => n.booking === cancelTarget && n.event === "Rental cancelled",
      ),
    );
    assert.equal(
      (await readOwner()).bookings.find((b) => b.id === cancelTarget)?.contact,
      null,
    );
    await assert.rejects(
      changeOwner("transition", { id: futureBooking, status: "Active" }),
      /Handover is only available during the rental dates/,
    );
    await assert.rejects(
      changeOwner("status", { id: itemId, status: "Paused" }),
      /accepted or active rental/,
    );

    // Same-day eligible listing for full Active -> Completed -> Review flow + block/unblock + pause image check
    const pumpPhotoId = "cccccccc-cccc-4ccc-8ccc-cccccccccccc";
    const pumpPhoto =
      "https://aqmoelumypduysxukvdg.supabase.co/storage/v1/object/public/equipment-images/" +
      owner1 +
      "/" +
      pumpPhotoId +
      ".webp";
    const { id: pumpId } = await changeOwner("listing", {
      body: {
        ...newForm((await readOwner()).profile),
        name: "Field Irrigation Pump",
        category: "water-pumps",
        brand: "Kirloskar",
        model: "KP-5",
        description: "Portable diesel irrigation pump",
        specs: { "Power source": "Diesel", "Flow (L/min)": "450" },
        images: [{ src: pumpPhoto, alt: "Pump" }],
        rate: 50000,
        deposit: 10000,
      },
    });
    assert.ok(pumpId);

    const blockStart = dayOffset((await readOwner()).today, 10);
    await changeOwner("block", {
      id: pumpId,
      start: blockStart,
      end: blockStart,
      reason: "Maintenance",
    });
    assert.ok(
      (await readOwner()).calendar.some(
        (c) => c.item === pumpId && c.day === blockStart && c.reason === "Maintenance",
      ),
    );
    await changeOwner("unblock", { id: pumpId, start: blockStart, end: blockStart });
    assert.ok(
      !(await readOwner()).calendar.some(
        (c) => c.item === pumpId && c.day === blockStart,
      ),
    );

    await as(farmer);
    const today = (await readFarmer()).today;
    const { booking: todayBooking } = await changeFarmer("request", {
      id: pumpId,
      start: today,
      end: today,
      delivery: false,
      operator: false,
    });
    assert.ok(todayBooking);

    await as(owner1);
    await changeOwner("transition", { id: todayBooking, status: "Accepted" });
    await changeOwner("transition", { id: todayBooking, status: "Active" });
    await changeOwner("transition", { id: todayBooking, status: "Completed" });

    await as(farmer);
    await changeFarmer("review", {
      id: todayBooking,
      rating: 5,
      body: "Strong water flow all day.",
    });

    await as(owner1);
    const finalOwner = await readOwner();
    const completed = finalOwner.bookings.find((b) => b.id === todayBooking)!;
    assert.equal(completed.status, "Completed");
    assert.equal(completed.completed_on, today);
    assert.equal(completed.review?.rating, 5);
    assert.ok(
      finalOwner.notifications.some(
        (n) => n.booking === todayBooking && n.event === "New equipment review",
      ),
    );
    const metrics = performance(finalOwner, today, today, pumpId!);
    assert.equal(metrics.total, 50000);
    assert.equal(metrics.rows[0].rented, 1);

    await changeOwner("status", { id: pumpId, status: "Paused" });
    await db.exec("reset role");
    assert.equal(
      (
        await db.query<{ ok: boolean }>(
          "select farm.is_published_image($1) ok",
          [owner1 + "/" + pumpPhotoId + ".webp"],
        )
      ).rows[0].ok,
      false,
    );
  } finally {
    await db.close();
  }
});
