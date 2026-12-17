"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import { Button } from "@/components/ui/button";
import { TextField } from "@/components/ui/text-field";
import { PublicPortfolioView } from "@/components/portfolio/public-portfolio-view";
import { savePortfolioSettingsAction } from "@/features/portfolio/actions";
import {
  portfolioSettingsSchema,
  type PortfolioSettingsValues,
} from "@/lib/validations/portfolio";
import type { PortfolioSettingsRow, PublicPortfolioData } from "@/services/portfolio";

export function PortfolioSettingsSection({
  initialSettings,
  previewData,
  siteOrigin,
}: {
  initialSettings: PortfolioSettingsRow;
  previewData: PublicPortfolioData;
  siteOrigin: string;
}) {
  const router = useRouter();
  const [previewing, setPreviewing] = useState(false);
  const [copied, setCopied] = useState(false);
  const [status, setStatus] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  const {
    register,
    control,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<PortfolioSettingsValues>({
    resolver: zodResolver(portfolioSettingsSchema),
    defaultValues: {
      handle: initialSettings.handle ?? "",
      publicProfile: initialSettings.public_profile,
      showAbout: initialSettings.show_about,
      showSkills: initialSettings.show_skills,
      showProjects: initialSettings.show_projects,
      showEvidence: initialSettings.show_evidence,
    },
  });

  const watchedHandle = useWatch({ control, name: "handle" }) ?? "";
  const watchedPublic = useWatch({ control, name: "publicProfile" });
  const watchedShowAbout = useWatch({ control, name: "showAbout" });
  const watchedShowSkills = useWatch({ control, name: "showSkills" });
  const watchedShowProjects = useWatch({ control, name: "showProjects" });
  const watchedShowEvidence = useWatch({ control, name: "showEvidence" });

  const shareUrl = watchedHandle ? `${siteOrigin}/p/${watchedHandle}` : "";

  const onSubmit = handleSubmit((values) => {
    setStatus(null);
    startTransition(async () => {
      const res = await savePortfolioSettingsAction(values);
      if (res.status === "ok") {
        setStatus({ kind: "ok", text: res.message });
        router.refresh();
      } else {
        setStatus({ kind: "error", text: res.message });
        if (res.fieldErrors?.handle) {
          setError("handle", { message: res.fieldErrors.handle });
        }
      }
    });
  });

  async function handleCopyLink() {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setStatus({ kind: "error", text: "Could not copy link. Copy it from the field above." });
    }
  }

  const livePreviewData: PublicPortfolioData = {
    handle: watchedHandle || "your-handle",
    profile: {
      ...previewData.profile,
      about: watchedShowAbout ? previewData.profile.about : null,
    },
    skills: watchedShowSkills ? previewData.skills : [],
    projects: watchedShowProjects ? previewData.projects : [],
    evidence: watchedShowEvidence ? previewData.evidence : [],
  };

  return (
    <div className="space-y-6">
      <section
        aria-labelledby="portfolio-settings-heading"
        className="rounded-lg border border-border-subtle bg-surface-raised p-6"
      >
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 id="portfolio-settings-heading" className="text-lg font-semibold text-foreground">
              Sharing and visibility
            </h2>
            <p className="mt-1 text-sm text-foreground-muted">
              Your email, phone, resumes, and private entries never appear on your public portfolio.
            </p>
          </div>
          <Button
            type="button"
            variant="secondary"
            onClick={() => setPreviewing((v) => !v)}
          >
            {previewing ? "Close anonymous preview" : "Preview as anonymous visitor"}
          </Button>
        </div>

        {status && (
          <p
            role={status.kind === "error" ? "alert" : "status"}
            className={`mb-4 rounded-md border px-3 py-2 text-sm ${
              status.kind === "error"
                ? "border-danger bg-surface text-danger"
                : "border-border-subtle bg-surface text-success"
            }`}
          >
            {status.text}
          </p>
        )}

        <form onSubmit={onSubmit} noValidate className="space-y-5">
          <TextField
            id="portfolio-handle"
            label="Public handle"
            placeholder="e.g. priya-sharma"
            hint="3–40 lowercase letters, numbers, or hyphens. Your link will be /p/<handle>."
            error={errors.handle?.message}
            {...register("handle")}
          />

          <label className="flex items-center gap-2 text-sm font-medium text-foreground">
            <input type="checkbox" {...register("publicProfile")} />
            Make my portfolio public at {watchedHandle ? `/p/${watchedHandle}` : "/p/<handle>"}
          </label>

          <fieldset className="space-y-2 rounded-md border border-border-subtle p-4">
            <legend className="px-1 text-sm font-medium text-foreground">
              Visible sections on public portfolio
            </legend>
            <label className="flex items-center gap-2 text-sm text-foreground">
              <input type="checkbox" {...register("showAbout")} />
              About summary
            </label>
            <label className="flex items-center gap-2 text-sm text-foreground">
              <input type="checkbox" {...register("showSkills")} />
              Skills (self-reported)
            </label>
            <label className="flex items-center gap-2 text-sm text-foreground">
              <input type="checkbox" {...register("showProjects")} />
              Public projects
            </label>
            <label className="flex items-center gap-2 text-sm text-foreground">
              <input type="checkbox" {...register("showEvidence")} />
              Public Proof-of-Work evidence
            </label>
          </fieldset>

          <div className="flex flex-wrap items-center gap-3">
            <Button type="submit" disabled={pending}>
              {pending ? "Saving…" : "Save portfolio settings"}
            </Button>
            {watchedPublic && shareUrl && (
              <Button type="button" variant="secondary" onClick={handleCopyLink}>
                {copied ? "Link copied" : "Copy share link"}
              </Button>
            )}
          </div>
        </form>
      </section>

      {previewing && (
        <section
          aria-label="Anonymous visitor preview"
          className="rounded-lg border border-border-control bg-surface p-6"
        >
          <p className="mb-4 text-xs font-semibold uppercase tracking-wide text-foreground-muted">
            Anonymous visitor preview ({watchedPublic ? "Public" : "Currently private"})
          </p>
          <PublicPortfolioView data={livePreviewData} />
        </section>
      )}
    </div>
  );
}
