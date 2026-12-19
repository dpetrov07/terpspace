import Image from "next/image";
import Link from "next/link";

export const brandLogo = "/terpspace.svg";

export function Brand({ className, onClick }: { className: string; onClick?: () => void }) {
  return (
    <Link className={className} href="/" onClick={onClick} aria-label="TerpSpace home">
      <Image className="brand-logo" src={brandLogo} width={36} height={36} alt="" />
      TerpSpace
    </Link>
  );
}
