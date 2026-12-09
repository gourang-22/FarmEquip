import { messages } from "@/i18n";
import { getLocale } from "@/i18n/server";
export default async function Loading() {
  const t = messages(await getLocale());
  return (
    <main
      id="main"
      className="farmLoading"
      aria-busy="true"
      aria-label={t.common.loadingWorkspace}
    >
      <p>{t.common.loadingWorkspace}</p>
      <div />
      <div />
      <div />
    </main>
  );
}
