import { Portal } from "@/components/farmer/portal";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ category?: string }>;
}) {
  return <Portal segments={["dashboard"]} query={await searchParams} />;
}
