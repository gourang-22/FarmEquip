import { randomUUID } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import sharp from "sharp";
import { database } from "@/lib/supabase";
import { demoCookie, readDemo } from "@/lib/demo";
import { ownerRpc } from "@/lib/owner/server";
import type { OwnerData } from "@/lib/owner/model";

const bucket = "equipment-images";
const maxBytes = 4 * 1024 * 1024;

async function authenticatedOwner(req: NextRequest) {
  const origin = req.headers.get("origin");
  if (
    !origin ||
    !URL.canParse(origin) ||
    new URL(origin).host !== req.headers.get("host") ||
    readDemo(req.cookies.get(demoCookie)?.value)
  ) {
    return null;
  }
  const db = await database();
  if (!db) return null;
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) return null;
  const { data } = await db
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single();
  if (data?.role !== "owner") return null;
  return { db, userId: user.id };
}

export async function POST(req: NextRequest) {
  const owner = await authenticatedOwner(req);
  if (!owner) {
    return NextResponse.json(
      { error: "Owner sign-in required." },
      { status: 403 },
    );
  }
  const length = Number(req.headers.get("content-length"));
  if (!length || length > maxBytes) {
    return NextResponse.json(
      { error: "Choose a photo up to 4 MB." },
      { status: 413 },
    );
  }
  try {
    const bytes = Buffer.from(await req.arrayBuffer());
    if (!bytes.length || bytes.length > maxBytes) throw Error("Size limit");
    const im = sharp(bytes, { limitInputPixels: 24000000 });
    const meta = await im.metadata();
    if (!["jpeg", "png", "webp"].includes(meta.format || "")) {
      throw Error("Unsupported image format");
    }
    const data = await im
      .rotate()
      .resize({
        width: 1400,
        height: 1400,
        fit: "inside",
        withoutEnlargement: true,
      })
      .webp({ quality: 80 })
      .toBuffer();

    const objectPath = `${owner.userId}/${randomUUID()}.webp`;
    const { error } = await owner.db.storage
      .from(bucket)
      .upload(objectPath, data, {
        contentType: "image/webp",
        upsert: false,
      });
    if (error) {
      return NextResponse.json(
        { error: "Photo upload failed. Please try again." },
        { status: 400 },
      );
    }
    const {
      data: { publicUrl },
    } = owner.db.storage.from(bucket).getPublicUrl(objectPath);
    return NextResponse.json({ src: publicUrl });
  } catch {
    return NextResponse.json(
      { error: "Upload failed. Use JPEG, PNG or WebP up to 4 MB." },
      { status: 400 },
    );
  }
}

export async function DELETE(req: NextRequest) {
  const owner = await authenticatedOwner(req);
  if (!owner) {
    return NextResponse.json(
      { error: "Owner sign-in required." },
      { status: 403 },
    );
  }
  try {
    const body = (await req.json()) as { src?: unknown };
    const src = typeof body.src === "string" ? body.src : "";
    const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
    if (!base || !URL.canParse(base)) throw Error("Missing URL");
    const prefix =
      new URL(base).origin + `/storage/v1/object/public/${bucket}/`;
    if (!src.startsWith(prefix)) {
      return NextResponse.json({ error: "Photo unavailable." }, { status: 400 });
    }
    const objectPath = src.slice(prefix.length);
    if (
      !objectPath.startsWith(owner.userId + "/") ||
      !/^[a-f0-9-]{36}\/[a-f0-9-]{36}\.webp$/i.test(objectPath)
    ) {
      return NextResponse.json({ error: "Photo unavailable." }, { status: 403 });
    }
    const workspace = (await ownerRpc(null)) as OwnerData;
    const inUse = workspace.items.some((item) =>
      item.images.some((im) => im.src === src),
    );
    if (inUse) {
      return NextResponse.json(
        { error: "Photo is still attached to a saved listing." },
        { status: 409 },
      );
    }
    const { error } = await owner.db.storage
      .from(bucket)
      .remove([objectPath]);
    if (error) {
      return NextResponse.json(
        { error: "Unable to delete photo." },
        { status: 400 },
      );
    }
    return NextResponse.json({ deleted: true });
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
}
