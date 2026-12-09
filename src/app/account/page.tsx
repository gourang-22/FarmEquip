import { identity } from "@/lib/identity";
import { categorySlug } from "@/lib/content";
import { redirect } from "next/navigation";
export default async function Account({
  searchParams,
}: {
  searchParams: Promise<{ category?: string }>;
}) {
  const person = await identity(),
    category = categorySlug((await searchParams).category);
  redirect(
    person
      ? "/" +
          person.role +
          "/dashboard" +
          (category ? "?category=" + category : "")
      : "/login",
  );
}
