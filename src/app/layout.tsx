import type { Metadata } from "next";
import "@fontsource/dm-sans/latin-400.css";
import "@fontsource/dm-sans/latin-600.css";
import "@fontsource/instrument-serif/latin-400.css";
import "@fontsource/instrument-serif/latin-400-italic.css";
import "./globals.css";
import "./refinement.css";
import { messages } from "@/i18n";
import { getLocale } from "@/i18n/server";
export const metadata: Metadata = {
  title: {
    default: "FarmEquip | Share Equipment. Empower Farmers.",
    template: "%s | FarmEquip",
  },
  description:
    "Explore agricultural equipment and connect with your farming community.",
  icons: { icon: "/mark.svg" },
};
export default async function Layout({
  children,
}: {
  children: React.ReactNode;
}) {
  const locale = await getLocale();
  const t = messages(locale);
  return (
    <html lang={locale}>
      <body>
        <a className="skip" href="#main">
          {t.common.skip}
        </a>
        {children}
      </body>
    </html>
  );
}
