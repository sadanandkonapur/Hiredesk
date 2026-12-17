"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { ConfirmButton } from "@/components/ui/confirm-button";
import { TextField } from "@/components/ui/text-field";
import {
  addCatalogSkillAction,
  addCustomSkillAction,
  deleteCandidateSkillAction,
  updateSkillProficiencyAction,
} from "@/features/profile/skills-projects-actions";
import {
  SKILL_PROFICIENCIES,
  type SkillProficiency,
} from "@/lib/validations/skills-projects";
import type { CandidateSkillRow, CatalogSkillRow } from "@/services/skills-projects";

const PROFICIENCY_LABELS: Record<SkillProficiency, string> = {
  beginner: "Beginner",
  intermediate: "Intermediate",
  advanced: "Advanced",
  expert: "Expert",
};

export function SkillsSection({
  catalog,
  initialSkills,
}: {
  catalog: CatalogSkillRow[];
  initialSkills: CandidateSkillRow[];
}) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [selectedSkillId, setSelectedSkillId] = useState("");
  const [catalogProficiency, setCatalogProficiency] = useState<SkillProficiency | "">("");
  const [customName, setCustomName] = useState("");
  const [customProficiency, setCustomProficiency] = useState<SkillProficiency | "">("");
  const [status, setStatus] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  const addedCatalogIds = useMemo(
    () => new Set(initialSkills.map((s) => s.skill_id).filter(Boolean)),
    [initialSkills],
  );

  const filteredCatalog = useMemo(() => {
    const q = search.trim().toLowerCase();
    return catalog.filter((item) => {
      if (addedCatalogIds.has(item.id)) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q)
      );
    });
  }, [catalog, addedCatalogIds, search]);

  function handleAddCatalog(event: React.FormEvent) {
    event.preventDefault();
    if (!selectedSkillId) {
      setStatus({ kind: "error", text: "Select a skill from the catalog." });
      return;
    }
    setStatus(null);
    startTransition(async () => {
      const res = await addCatalogSkillAction({
        skillId: selectedSkillId,
        proficiency: catalogProficiency,
      });
      if (res.status === "ok") {
        setSelectedSkillId("");
        setCatalogProficiency("");
        setSearch("");
        setStatus({ kind: "ok", text: res.message });
        router.refresh();
      } else {
        setStatus({ kind: "error", text: res.message });
      }
    });
  }

  function handleAddCustom(event: React.FormEvent) {
    event.preventDefault();
    setStatus(null);
    startTransition(async () => {
      const res = await addCustomSkillAction({
        customName,
        proficiency: customProficiency,
      });
      if (res.status === "ok") {
        setCustomName("");
        setCustomProficiency("");
        setStatus({ kind: "ok", text: res.message });
        router.refresh();
      } else {
        setStatus({ kind: "error", text: res.fieldErrors?.customName ?? res.message });
      }
    });
  }

  function handleUpdateProficiency(id: string, proficiency: SkillProficiency | "") {
    setStatus(null);
    startTransition(async () => {
      const res = await updateSkillProficiencyAction({ id, proficiency });
      if (res.status === "ok") {
        setStatus({ kind: "ok", text: res.message });
        router.refresh();
      } else {
        setStatus({ kind: "error", text: res.message });
      }
    });
  }

  function handleDelete(id: string) {
    setStatus(null);
    startTransition(async () => {
      const res = await deleteCandidateSkillAction(id);
      if (res.status === "ok") {
        setStatus({ kind: "ok", text: res.message });
        router.refresh();
      } else {
        setStatus({ kind: "error", text: res.message });
      }
    });
  }

  return (
    <section
      aria-labelledby="skills-heading"
      className="rounded-lg border border-border-subtle bg-surface-raised p-6"
    >
      <div className="mb-4">
        <h2 id="skills-heading" className="text-lg font-semibold text-foreground">
          Technical and domain skills
        </h2>
        <p className="mt-1 text-sm text-foreground-muted">
          Pick from the catalog or add a custom skill. All skills are stored as self-reported; custom
          entries are flagged for later normalization.
        </p>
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

      <div className="grid gap-6 md:grid-cols-2">
        <form onSubmit={handleAddCatalog} className="space-y-3 rounded-md border border-border-subtle p-4">
          <h3 className="text-sm font-semibold text-foreground">Add from catalog</h3>
          <TextField
            id="skill-search"
            label="Search catalog"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="TypeScript, PostgreSQL, Figma..."
          />
          <div>
            <label htmlFor="catalog-skill-select" className="block text-sm font-medium text-foreground">
              Skill
            </label>
            <select
              id="catalog-skill-select"
              value={selectedSkillId}
              onChange={(e) => setSelectedSkillId(e.target.value)}
              className="mt-1 block w-full rounded-md border border-border-control bg-surface px-3 py-2 text-sm text-foreground"
            >
              <option value="">
                {filteredCatalog.length === 0 ? "No matching skills" : "Select a skill"}
              </option>
              {filteredCatalog.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name} ({item.category})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="catalog-proficiency" className="block text-sm font-medium text-foreground">
              Self-declared proficiency (optional)
            </label>
            <select
              id="catalog-proficiency"
              value={catalogProficiency}
              onChange={(e) => setCatalogProficiency(e.target.value as SkillProficiency | "")}
              className="mt-1 block w-full rounded-md border border-border-control bg-surface px-3 py-2 text-sm text-foreground"
            >
              <option value="">Not specified</option>
              {SKILL_PROFICIENCIES.map((level) => (
                <option key={level} value={level}>
                  {PROFICIENCY_LABELS[level]}
                </option>
              ))}
            </select>
          </div>
          <Button type="submit" disabled={pending || !selectedSkillId}>
            {pending ? "Saving…" : "Add catalog skill"}
          </Button>
        </form>

        <form onSubmit={handleAddCustom} className="space-y-3 rounded-md border border-border-subtle p-4">
          <h3 className="text-sm font-semibold text-foreground">Add a custom skill</h3>
          <TextField
            id="custom-skill-name"
            label="Skill name"
            value={customName}
            onChange={(e) => setCustomName(e.target.value)}
            placeholder="e.g. Embedded C, AutoCAD"
            hint="Stored as self-reported and queued for catalog normalization."
          />
          <div>
            <label htmlFor="custom-proficiency" className="block text-sm font-medium text-foreground">
              Self-declared proficiency (optional)
            </label>
            <select
              id="custom-proficiency"
              value={customProficiency}
              onChange={(e) => setCustomProficiency(e.target.value as SkillProficiency | "")}
              className="mt-1 block w-full rounded-md border border-border-control bg-surface px-3 py-2 text-sm text-foreground"
            >
              <option value="">Not specified</option>
              {SKILL_PROFICIENCIES.map((level) => (
                <option key={level} value={level}>
                  {PROFICIENCY_LABELS[level]}
                </option>
              ))}
            </select>
          </div>
          <Button type="submit" variant="secondary" disabled={pending || !customName.trim()}>
            {pending ? "Saving…" : "Add custom skill"}
          </Button>
        </form>
      </div>

      <div className="mt-6">
        <h3 className="text-sm font-semibold text-foreground">Your skills ({initialSkills.length})</h3>
        {initialSkills.length === 0 ? (
          <p className="mt-2 text-sm text-foreground-muted">
            No skills added yet. Select a skill from the catalog or add a custom one above.
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-border-subtle rounded-md border border-border-subtle">
            {initialSkills.map((skill) => (
              <li
                key={skill.id}
                className="flex flex-wrap items-center justify-between gap-3 px-4 py-3"
              >
                <div>
                  <p className="text-sm font-medium text-foreground">{skill.skill_name}</p>
                  <p className="text-xs text-foreground-muted">
                    Self-reported
                    {skill.skill_category ? ` · ${skill.skill_category}` : ""}
                    {skill.needs_normalization ? " · Custom (pending normalization)" : ""}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <label className="sr-only" htmlFor={`prof-${skill.id}`}>
                    Proficiency for {skill.skill_name}
                  </label>
                  <select
                    id={`prof-${skill.id}`}
                    value={skill.proficiency ?? ""}
                    disabled={pending}
                    onChange={(e) =>
                      handleUpdateProficiency(skill.id, e.target.value as SkillProficiency | "")
                    }
                    className="rounded-md border border-border-control bg-surface px-2 py-1 text-sm text-foreground"
                  >
                    <option value="">Not specified</option>
                    {SKILL_PROFICIENCIES.map((level) => (
                      <option key={level} value={level}>
                        {PROFICIENCY_LABELS[level]}
                      </option>
                    ))}
                  </select>
                  <ConfirmButton
                    label="Remove"
                    confirmText={`Remove ${skill.skill_name}?`}
                    onConfirm={() => handleDelete(skill.id)}
                    pending={pending}
                  />
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
