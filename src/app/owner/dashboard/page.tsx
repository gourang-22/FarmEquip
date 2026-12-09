import { OwnerPortal } from "@/components/owner/portal";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ category?: string }>;
}) {
  return <OwnerPortal parts={["dashboard"]} query={await searchParams} />;
}
