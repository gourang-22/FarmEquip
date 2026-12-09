import { Portal } from "@/components/farmer/portal";
export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ section: string[] }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return (
    <Portal segments={(await params).section} query={await searchParams} />
  );
}
