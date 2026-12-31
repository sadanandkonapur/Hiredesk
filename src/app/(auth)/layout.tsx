import type { ReactNode } from "react";
import { PublicShell } from "@/components/layout/public-shell";

export const metadata = { robots: { index: false, follow: false } };

export default function AuthLayout({ children }: { children: ReactNode }) {
  return <PublicShell>{children}</PublicShell>;
}
