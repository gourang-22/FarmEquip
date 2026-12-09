import { OwnerPortal } from "@/components/owner/portal";
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ section: string[] }>;
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  return (
    <OwnerPortal parts={(await params).section} query={await searchParams} />
  );
}
