import Image from "next/image";
import logo from "@/app/icon.png";
import { cn } from "@/lib/utils";

/** HireDesk logo shown beside the site name. The name next to it provides the accessible label. */
export function BrandLogo({ className }: { className?: string }) {
  return (
    <Image
      src={logo}
      alt=""
      width={40}
      height={40}
      priority
      className={cn("size-9 shrink-0 object-contain sm:size-10", className)}
    />
  );
}
