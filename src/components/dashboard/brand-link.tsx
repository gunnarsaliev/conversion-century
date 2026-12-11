import Image from "next/image";
import Link from "next/link";

import { cn } from "@/lib/utils";

const LOGO_SRC = "https://pub-05efc1b2acd64b71beacdf66eed34654.r2.dev/icon.png";

// Logo and name, linking to the dashboard home.
const BrandLink = ({ className }: { className?: string }) => (
  <Link
    href="/dashboard"
    className={cn(
      "flex min-w-0 items-center gap-1.5 rounded-lg py-1 outline-none focus-visible:ring-2 focus-visible:ring-sidebar-ring",
      className,
    )}
  >
    <Image src={LOGO_SRC} alt="" width={24} height={24} className="size-6 shrink-0" />
    <span className="truncate text-sm leading-tight font-bold tracking-tight">
      Conversion Century
    </span>
  </Link>
);

export { BrandLink };
