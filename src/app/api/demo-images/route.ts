import { NextRequest, NextResponse } from "next/server";
import sharp from "sharp";
import { ownerRpc } from "@/lib/owner/server";
import { readDemo, demoCookie } from "@/lib/demo";
export async function POST(req: NextRequest) {
  const origin = req.headers.get("origin");
  if (
    !origin || !URL.canParse(origin) || new URL(origin).host !== req.headers.get("host") ||
    readDemo(req.cookies.get(demoCookie)?.value) !== "owner"
  )
    return NextResponse.json({ error: "Owner demo required" }, { status: 403 });
  const limit = 4 * 1024 * 1024;
  const length = Number(req.headers.get("content-length"));
  if (!length || length > limit)
    return NextResponse.json(
      { error: "Choose a photo up to 4 MB." },
      { status: 413 },
    );
  try {
    const bytes = Buffer.from(await req.arrayBuffer());
    if (bytes.length > limit) throw Error();
    const im = sharp(bytes, { limitInputPixels: 24000000 });
    const meta = await im.metadata();
    if (!["jpeg", "png", "webp"].includes(meta.format || "")) throw Error();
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
    const { id } = (await ownerRpc("asset", {
      data: data.toString("base64"),
    })) as { id: string };
    return NextResponse.json({ src: "/api/demo-images/" + id });
  } catch {
    return NextResponse.json(
      {
        error:
          "Upload failed. Use JPEG, PNG or WebP within the demo storage limit.",
      },
      { status: 400 },
    );
  }
}
