import { NextRequest } from "next/server";
import { readDemo, demoCookie } from "@/lib/demo";
import { demoRpc } from "@/lib/farmer/demo-store";
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const token = req.cookies.get(demoCookie)?.value,
    id = (await params).id;
  if (
    !token ||
    !readDemo(token) ||
    !/^([a-f\d]{8}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{12})$/i.test(id)
  )
    return new Response(null, { status: 404 });
  const data = await demoRpc(token, null, id, "asset");
  return data
    ? new Response(Uint8Array.from(Buffer.from(data as string, "base64")), {
        headers: {
          "Content-Type": "image/webp",
          "Cache-Control": "private,no-store",
          "X-Content-Type-Options": "nosniff",
        },
      })
    : new Response(null, { status: 404 });
}
