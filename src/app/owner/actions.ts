"use server";
import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { ownerRpc } from "@/lib/owner/server";
import { listingSchema } from "@/lib/owner/model";
import { demoCookie, readDemo } from "@/lib/demo";
import { langCookie, messages, resolveLocale } from "@/i18n";
import { getLocale } from "@/i18n/server";
function validStorageImage(src: string) {
  if (
    /^\/images\/(tractors|harvesters|rotavators|sprayers|seed-drills|water-pumps)(-detail)?\.webp$/.test(
      src,
    )
  )
    return true;
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!base || !URL.canParse(base)) return false;
  const prefix =
    new URL(base).origin + "/storage/v1/object/public/equipment-images/";
  return (
    src.startsWith(prefix) &&
    /^([a-f0-9-]{36})\/([a-f0-9-]{36})\.webp$/i.test(src.slice(prefix.length))
  );
}
export async function changeOwner(
  action: string,
  p: Record<string, unknown>,
): Promise<{ id?: string; error?: string }> {
  const t = messages(await getLocale());
  try {
    if (
      ![
        "listing",
        "status",
        "transition",
        "profile",
        "draft",
        "block",
        "unblock",
        "read",
      ].includes(action) ||
      JSON.stringify(p).length > 32000
    )
      return { error: t.owner.actionErrors.invalidOp };
    if (action === "listing") {
      const parsed = listingSchema.safeParse(p.body);
      if (!parsed.success)
        return {
          error: parsed.error.issues
            .map((i) => i.path.join(" ") + ": " + i.message)
            .join(" · "),
        };
      const isDemo = readDemo((await cookies()).get(demoCookie)?.value) === "owner";
      if (!isDemo && parsed.data.images.some((im) => !validStorageImage(im.src)))
        return { error: "Photo unavailable" };
      p = { ...p, body: parsed.data };
    }
    const result = await ownerRpc(action, p);
    if (action === "profile" && typeof p.language === "string") {
      (await cookies()).set(langCookie, resolveLocale(p.language), {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: 31536000,
      });
    }
    if (action !== "draft") {
      revalidatePath("/owner", "layout");
      revalidatePath("/farmer", "layout");
      revalidatePath("/", "layout");
    }
    return result as { id?: string };
  } catch (e) {
    const m = e instanceof Error ? e.message : "";
    return {
      error:
        /^(Cannot accept|Choose valid|The range|An accepted|Edit this listing|This rental|This date|Use the demo|Handover is only|Return can be|Booking unavailable|Listing unavailable|Invalid block|Invalid listing|Photo unavailable|Name and business|Check language|Owner demo required|Owner sign-in required)/.test(
          m,
        )
          ? m
          : t.owner.actionErrors.fallback,
    };
  }
}
