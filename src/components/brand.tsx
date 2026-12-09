import Link from "next/link";
import Image from "next/image";
export function Brand({ ariaLabel = "FarmEquip home" }: { ariaLabel?: string }) {
  return (
    <Link href="/" className="brand" aria-label={ariaLabel}>
      <Image src="/mark.svg" alt="" width={35} height={35} />
      FarmEquip
    </Link>
  );
}
