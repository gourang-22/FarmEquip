"use server";
import { cookies } from "next/headers";
import { farmerRpc } from "@/lib/farmer/server";
import { revalidatePath } from "next/cache";
import { langCookie, messages, resolveLocale } from "@/i18n";
import { getLocale } from "@/i18n/server";
const errorMessages = [
  "Farmer sign-in required",
  "Listing unavailable",
  "Booking unavailable",
  "Review unavailable",
  "Compare up to three listings",
  "Choose a valid future rental of up to 366 days",
  "Selected dates are unavailable",
  "Selected service is unavailable",
  "Pricing changed. Review the current estimate",
  "Only pending requests can be cancelled",
  "A completed rental is required",
  "This request or review already exists",
  "Check name and language",
  "Profile field too long",
  "Rental is shorter than the listing minimum",
  "Pickup is unavailable",
  "Delivery address is outside the service radius or missing coordinates",
];
export async function updateFarmer(
  action: string,
  p: Record<string, unknown>,
): Promise<{ error?: string; booking?: string }> {
  const t = messages(await getLocale());
  try {
    if (JSON.stringify(p).length > 8000)
      return { error: t.farmer.actionErrors.tooLong };
    const result = (await farmerRpc(action, p)) as { booking?: string };
    if (action === "profile" && typeof p.language === "string") {
      (await cookies()).set(langCookie, resolveLocale(p.language), {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: 31536000,
      });
    }
    if (action !== "viewed") {
      revalidatePath("/farmer", "layout");
      revalidatePath("/", "layout");
    }
    return result;
  } catch (err) {
    const text = err instanceof Error ? err.message : "";
    return {
      error:
        errorMessages.find((m) => text.includes(m)) ||
        t.farmer.actionErrors.fallback,
    };
  }
}
