"use client";
import { useActionState } from "react";
import { ArrowRight } from "lucide-react";
import { startDemo } from "@/app/actions";
import type { Role } from "@/lib/content";
import { messages, type Locale } from "@/i18n";
export function DemoButton({
  role,
  category,
  locale = "en",
  className = "textbtn",
}: {
  role: Role;
  category?: string;
  locale?: Locale;
  className?: string;
}) {
  const t = messages(locale);
  const [state, action, pending] = useActionState(startDemo, { message: "" });
  return (
    <form action={action}>
      <input type="hidden" name="role" value={role} />
      <input type="hidden" name="category" value={category ?? ""} />
      <button className={className} disabled={pending}>
        {pending
          ? t.common.openingDemo
          : role === "farmer"
            ? t.common.exploreAsFarmer
            : t.common.exploreAsOwner}{" "}
        <ArrowRight size={15} />
      </button>
      <small role="status">{state.message}</small>
    </form>
  );
}
