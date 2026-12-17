"use client";

import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/layout/page-header";

/**
 * Error boundary for routes under the root layout. It shows no error text, so no
 * internal detail or personal data reaches the page. Server errors are logged on the server.
 */
export default function ErrorPage({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-col gap-8 px-4 py-16 md:px-6">
      <PageHeader title="Something went wrong" description="The page could not be loaded. Try again." />
      <div>
        <Button type="button" onClick={() => reset()}>
          Try again
        </Button>
      </div>
    </div>
  );
}
