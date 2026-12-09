"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { database } from "@/lib/supabase";
import {
  roleSchema,
  loginSchema,
  registerSchema,
  emailSchema,
  resetSchema,
} from "@/lib/validation";
import { issueDemo, readDemo, demoCookie, demoLifetime } from "@/lib/demo";
import { demoRpc } from "@/lib/farmer/demo-store";
import { categorySlug } from "@/lib/content";
import { langCookie, messages, resolveLocale } from "@/i18n";
import { getLocale } from "@/i18n/server";
export type Feedback = { message: string };

export async function setLanguage(nextLocale: string) {
  const locale = resolveLocale(nextLocale);
  const jar = await cookies();
  jar.set(langCookie, locale, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 31536000,
  });
  const demoToken = jar.get(demoCookie)?.value;
  const demoRole = readDemo(demoToken);
  try {
    if (demoRole && demoToken) {
      const ws = (await demoRpc(demoToken, null, {}, demoRole)) as {
        profile?: Record<string, unknown>;
      };
      if (ws?.profile) {
        await demoRpc(
          demoToken,
          "profile",
          { ...ws.profile, language: locale },
          demoRole,
        );
      }
    } else {
      const db = await database();
      if (db) {
        const {
          data: { user },
        } = await db.auth.getUser();
        if (user) {
          await db
            .from("profiles")
            .update({ preferred_language: locale })
            .eq("id", user.id);
        }
      }
    }
  } catch {
    /* Cookie remains updated even if background profile sync is unavailable. */
  }
  revalidatePath("/", "layout");
}

function localizedValidationMessage(
  issueMessage: string,
  errs: ReturnType<typeof messages>["auth"]["errors"],
): string {
  const map: Record<string, string> = {
    "Enter a valid email address.": errs.validEmail,
    "Use at least 8 characters.": errs.passwordMin,
    "Use at most 128 characters.": errs.passwordMax,
    "Enter your password.": errs.passwordRequired,
    "Your passwords must match.": errs.passwordsMismatch,
    "Enter your full name.": errs.fullNameRequired,
    "Please acknowledge the terms.": errs.acknowledgeTerms,
  };
  return map[issueMessage] ?? issueMessage;
}

export async function startDemo(
  _: Feedback,
  form: FormData,
): Promise<Feedback> {
  const t = messages(await getLocale());
  const role = roleSchema.safeParse(form.get("role"));
  if (!role.success) return { message: t.auth.errors.invalidRole };
  const jar = await cookies();
  const token = issueDemo(role.data, jar.get(demoCookie)?.value);
  if (!token)
    return {
      message: t.auth.errors.missingDemoSecret,
    };
  const db = await database();
  if (db && (await db.auth.getUser()).data.user)
    return { message: t.auth.errors.signOutBeforeDemo };
  jar.set(demoCookie, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: Math.min(
      demoLifetime,
      Math.ceil((Number(token.split(".")[1]) - Date.now()) / 1000),
    ),
  });
  const category = categorySlug(form.get("category"));
  const listing = String(form.get("listing") || "");
  if (
    role.data === "farmer" &&
    /^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(listing)
  )
    redirect("/farmer/equipment/" + listing);
  redirect(
    "/" + role.data + "/dashboard" + (category ? "?category=" + category : ""),
  );
}
export async function logout() {
  const jar = await cookies();
  const demo = readDemo(jar.get(demoCookie)?.value);
  const db = demo ? null : await database();
  if (db) {
    const { error } = await db.auth.signOut({ scope: "local" });
    if (error && error.name !== "AuthSessionMissingError")
      throw new Error("Sign out failed. Please try again.");
  }
  jar.delete(demoCookie);
  redirect("/");
}
export async function authenticate(
  mode: string,
  _: Feedback,
  form: FormData,
): Promise<Feedback> {
  const t = messages(await getLocale());
  const unavailable = { message: t.auth.errors.unavailable };
  const input = Object.fromEntries(form);
  const schema =
    mode === "register"
      ? registerSchema
      : mode === "login"
        ? loginSchema
        : mode === "forgot"
          ? emailSchema
          : mode === "reset"
            ? resetSchema
            : null;
  if (!schema) return { message: t.auth.errors.unknownAction };
  const parsed = schema.safeParse(mode === "forgot" ? input.email : input);
  if (!parsed.success)
    return {
      message: localizedValidationMessage(
        parsed.error.issues[0].message,
        t.auth.errors,
      ),
    };
  const db = await database();
  if (!db) return unavailable;
  const category = categorySlug(input.category);
  const suffix = category ? "?category=" + category : "";
  const site = process.env.SITE_URL;
  const email = String(input.email ?? "").trim(),
    password = String(input.password ?? "");
  try {
    if (mode === "register") {
      if (!site) return unavailable;
      const { data, error } = await db.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: new URL("/auth/confirm" + suffix, site).href,
          data: { full_name: String(input.fullName).trim(), role: input.role },
        },
      });
      if (error) return { message: error.message };
      if (!data.session)
        return {
          message: t.auth.errors.checkEmailVerify,
        };
    }
    if (mode === "login") {
      const { error } = await db.auth.signInWithPassword({ email, password });
      if (error)
        return {
          message:
            error.code === "email_not_confirmed"
              ? t.auth.errors.verifyEmailFirst
              : t.auth.errors.invalidCredentials,
        };
    }
    if (mode === "forgot") {
      if (!site) return unavailable;
      const { error } = await db.auth.resetPasswordForEmail(email, {
        redirectTo: new URL("/auth/confirm?recovery=1", site).href,
      });
      if (error)
        return {
          message: t.auth.errors.resetEmailFailed,
        };
      return {
        message: t.auth.errors.resetEmailSent,
      };
    }
    if (mode === "reset") {
      if (readDemo((await cookies()).get(demoCookie)?.value))
        return { message: t.auth.errors.openResetLinkFirst };
      const {
        data: { user },
      } = await db.auth.getUser();
      if (!user) return { message: t.auth.errors.openResetLinkFirst };
      const { error } = await db.auth.updateUser({ password });
      if (error) return { message: error.message };
    }
  } catch {
    return {
      message: t.auth.errors.serviceUnreachable,
    };
  }
  (await cookies()).delete(demoCookie);
  redirect("/account" + suffix);
}
