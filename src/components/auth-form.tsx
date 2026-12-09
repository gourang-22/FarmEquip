"use client";
import { useActionState, useState } from "react";
import Link from "next/link";
import { ArrowRight, Eye, EyeOff, Sprout, Tractor } from "lucide-react";
import { authenticate } from "@/app/actions";
import { DemoButton } from "./session-buttons";
import type { Role } from "@/lib/content";
import { messages, type Locale } from "@/i18n";
export type Mode = "login" | "register" | "forgot" | "reset";
function Field({
  name,
  label,
  type = "text",
  auto,
  showPrefix,
  hidePrefix,
}: {
  name: string;
  label: string;
  type?: string;
  auto: string;
  showPrefix: string;
  hidePrefix: string;
}) {
  const [visible, setVisible] = useState(false);
  return (
    <label className="field">
      {label}
      <span>
        <input
          required
          name={name}
          autoComplete={auto}
          type={visible ? "text" : type}
          maxLength={name === "fullName" ? 100 : undefined}
        />
        {type === "password" && (
          <button
            type="button"
            aria-label={(visible ? hidePrefix : showPrefix) + label.toLowerCase()}
            onClick={() => setVisible(!visible)}
          >
            {visible ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        )}
      </span>
    </label>
  );
}
export function AuthForm({
  mode,
  initialRole,
  category,
  notice,
  locale = "en",
}: {
  mode: Mode;
  initialRole: Role;
  category?: string;
  notice?: string;
  locale?: Locale;
}) {
  const t = messages(locale);
  const a = t.auth;
  const [role, setRole] = useState(initialRole);
  const [state, action, pending] = useActionState(
    authenticate.bind(null, mode),
    { message: "" },
  );
  const suffix = "?role=" + role + (category ? "&category=" + category : "");
  const catLabel = category
    ? t.categories[category as keyof typeof t.categories]?.name ||
      category.replaceAll("-", " ")
    : undefined;
  return (
    <div className="authForm" key={mode}>
      {(mode === "login" || mode === "register") && (
        <section className="authDemo" aria-labelledby="auth-demo-heading">
          <h2 id="auth-demo-heading" className="authDemoTitle">
            {a.demoHeading}
          </h2>
          <p className="authDemoSub">{a.demoSubtitle}</p>
          <div className="authDemoActions">
            <DemoButton
              role="farmer"
              category={category}
              locale={locale}
              className="btn forest"
            />
            <DemoButton
              role="owner"
              locale={locale}
              className="btn authDemoSecondary"
            />
          </div>
        </section>
      )}
      <div className="kicker">
        <span /> {a.kicker}
      </div>
      <h1>{a.titles[mode]}</h1>
      <p>{a.subtitles[mode]}</p>
      {notice === "expired" && <p role="alert">{a.expiredNotice}</p>}
      {catLabel && (
        <small>
          {a.selectedEquipment} · {catLabel}
        </small>
      )}
      <form action={action} className="formStack" aria-busy={pending}>
        <input type="hidden" name="category" value={category ?? ""} />
        {mode === "register" && (
          <>
            <fieldset>
              <legend>{a.accountRoleLegend}</legend>
              <div className="roles">
                {(["farmer", "owner"] as const).map((r) => (
                  <label key={r} className={role === r ? "selected" : ""}>
                    <input
                      type="radio"
                      name="role"
                      value={r}
                      checked={role === r}
                      onChange={() => setRole(r)}
                    />
                    {r === "farmer" ? (
                      <Sprout size={18} />
                    ) : (
                      <Tractor size={18} />
                    )}{" "}
                    {r === "farmer"
                      ? t.marketing.farmerRole
                      : t.marketing.ownerRole}
                  </label>
                ))}
              </div>
            </fieldset>
            <Field
              name="fullName"
              label={a.fullName}
              auto="name"
              showPrefix={a.showPrefix}
              hidePrefix={a.hidePrefix}
            />
          </>
        )}
        {mode !== "reset" && (
          <Field
            name="email"
            label={a.email}
            type="email"
            auto="email"
            showPrefix={a.showPrefix}
            hidePrefix={a.hidePrefix}
          />
        )}
        {mode !== "forgot" && (
          <Field
            name="password"
            label={a.password}
            type="password"
            auto={mode === "login" ? "current-password" : "new-password"}
            showPrefix={a.showPrefix}
            hidePrefix={a.hidePrefix}
          />
        )}{" "}
        {(mode === "register" || mode === "reset") && (
          <Field
            name="confirm"
            label={a.confirmPassword}
            type="password"
            auto="new-password"
            showPrefix={a.showPrefix}
            hidePrefix={a.hidePrefix}
          />
        )}
        {mode === "login" && (
          <Link href="/forgot" className="under">
            {a.forgotLink}
          </Link>
        )}
        {mode === "register" && (
          <label className="terms">
            <input type="checkbox" name="terms" required />{" "}
            {a.acknowledgePrefix}
            <Link href="/terms" className="under">
              {a.termsLink}
            </Link>
            .
          </label>
        )}
        <div className="formFeedback" role="status" key={state.message}>
          {state.message}
        </div>
        <button className="btn forest" disabled={pending}>
          {pending ? a.pleaseWait : a.submitLabels[mode]}
          <ArrowRight size={16} />
        </button>
      </form>
      <p>
        {mode === "login" ? (
          <>
            {a.newToPlatform}{" "}
            <Link className="under" href={"/register" + suffix}>
              {a.createAccountLink}
            </Link>
          </>
        ) : (
          <Link href={"/login" + suffix} className="under">
            {a.backToSignIn}
          </Link>
        )}
      </p>
    </div>
  );
}
