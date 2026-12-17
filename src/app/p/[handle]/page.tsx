import { notFound } from "next/navigation";
import { PublicPortfolioView } from "@/components/portfolio/public-portfolio-view";
import { loadPublicPortfolioByHandle } from "@/services/portfolio";

export const dynamic = "force-dynamic";

export default async function PublicPortfolioPage({
  params,
}: {
  params: Promise<{ handle: string }>;
}) {
  const { handle } = await params;
  const data = await loadPublicPortfolioByHandle(handle);
  if (!data) notFound();

  return (
    <main className="mx-auto max-w-4xl px-4 py-10">
      <PublicPortfolioView data={data} />
    </main>
  );
}
