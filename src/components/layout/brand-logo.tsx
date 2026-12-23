import Image from "next/image";
import logo from "@/app/icon.png";
import { cn } from "@/lib/utils";

/** HireDesk logo shown beside the site name. The name next to it provides the accessible label. */
export function BrandLogo({
  className,
  loading = "eager",
}: {
  className?: string;
  /** Headers are above the fold, so the default is eager. Pass "lazy" below the fold, such as in the footer. */
  loading?: "eager" | "lazy";
}) {
  return (
    <Image
      src={logo}
      alt=""
      width={40}
      height={40}
      loading={loading}
      className={cn("size-9 shrink-0 object-contain sm:size-10", className)}
    />
  );
}
