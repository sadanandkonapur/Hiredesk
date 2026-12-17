import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import { CareerTwinWorkspace } from "@/components/ai/career-twin-workspace";
import { requireAccess } from "@/lib/auth/guards";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "AI Career Twin",
};

export default async function CareerTwinPage() {
  const access = await requireAccess("individual");
  if (!access.ok) return null;

  const aiConfigured = Boolean(process.env.LLM_API_KEY?.trim());

  return (
    <div className="space-y-8">
      <PageHeader
        title="AI Career Twin"
        description="Structured suggestions based on your confirmed profile. AI never publishes changes or makes hiring decisions."
      />
      <CareerTwinWorkspace aiConfigured={aiConfigured} />
    </div>
  );
}
