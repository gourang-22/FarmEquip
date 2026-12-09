"use client";
import { useActionState } from "react";
import { Repeat2 } from "lucide-react";
import { startDemo } from "@/app/actions";
import { messages, type Locale } from "@/i18n";
export function DemoSwitch({
  role,
  locale = "en",
}: {
  role: "farmer" | "owner";
  locale?: Locale;
}) {
  const t = messages(locale);
  const [r, action, pending] = useActionState(startDemo, { message: "" });
  const label =
    role === "owner" ? t.common.switchToOwnerDemo : t.common.switchToFarmerDemo;
  return (
    <form action={action}>
      <input type="hidden" name="role" value={role} />
      <button disabled={pending} title={label}>
        <Repeat2 size={17} />
        <span>{label}</span>
      </button>
      {r.message && <small role="alert">{r.message}</small>}
    </form>
  );
}
