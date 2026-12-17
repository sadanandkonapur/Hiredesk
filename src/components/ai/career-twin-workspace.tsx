"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { TextArea } from "@/components/ui/text-area";
import { TextField } from "@/components/ui/text-field";
import {
  runCareerRoadmapAction,
  runInterviewPrepAction,
  runJobAnalysisAction,
  runProfileImprovementAction,
  runResumeImprovementAction,
  runSkillGapAction,
} from "@/features/ai/actions";

export function CareerTwinWorkspace({ aiConfigured }: { aiConfigured: boolean }) {
  const [status, setStatus] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [resultJson, setResultJson] = useState<string | null>(null);
  const [roleDesc, setRoleDesc] = useState("");
  const [goal, setGoal] = useState("");
  const [hoursPerWeek, setHoursPerWeek] = useState("6");
  const [jobDesc, setJobDesc] = useState("");
  const [targetRole, setTargetRole] = useState("");
  const [bulletsText, setBulletsText] = useState("");
  const [pending, startTransition] = useTransition();

  function runAction(fn: () => Promise<{ status: string; message: string; data?: unknown }>) {
    setStatus(null);
    setResultJson(null);
    startTransition(async () => {
      const res = await fn();
      if (res.status === "ok") {
        setStatus({ kind: "ok", text: res.message });
        setResultJson(JSON.stringify(res.data, null, 2));
      } else {
        setStatus({ kind: "error", text: res.message });
      }
    });
  }

  return (
    <div className="space-y-6">
      {!aiConfigured && (
        <div
          role="status"
          className="rounded-lg border border-border-control bg-surface-raised p-4 text-sm text-foreground"
        >
          <p className="font-semibold">AI is not configured</p>
          <p className="mt-1 text-foreground-muted">
            No server-side AI provider key is set. AI Career Twin makes no external calls and never
            returns fabricated suggestions.
          </p>
        </div>
      )}

      {status && (
        <p
          role={status.kind === "error" ? "alert" : "status"}
          className={`rounded-md border px-3 py-2 text-sm ${
            status.kind === "error"
              ? "border-danger bg-surface text-danger"
              : "border-border-subtle bg-surface text-success"
          }`}
        >
          {status.text}
        </p>
      )}

      <div className="grid gap-6 md:grid-cols-2">
        <section className="rounded-lg border border-border-subtle bg-surface-raised p-5 space-y-3">
          <h2 className="text-base font-semibold text-foreground">Profile improvement</h2>
          <p className="text-sm text-foreground-muted">
            Proposes clearer wording for your headline and about summary based on confirmed data.
            Nothing is published without your acceptance.
          </p>
          <Button
            type="button"
            disabled={pending}
            onClick={() => runAction(() => runProfileImprovementAction())}
          >
            {pending ? "Working…" : "Suggest improvements"}
          </Button>
        </section>

        <section className="rounded-lg border border-border-subtle bg-surface-raised p-5 space-y-3">
          <h2 className="text-base font-semibold text-foreground">Skill gap analysis</h2>
          <TextArea
            id="ai-role-desc"
            label="Target role description"
            rows={3}
            value={roleDesc}
            onChange={(e) => setRoleDesc(e.target.value)}
            placeholder="Paste a role description to compare against your confirmed skills."
          />
          <Button
            type="button"
            disabled={pending}
            onClick={() => runAction(() => runSkillGapAction({ targetRoleDescription: roleDesc }))}
          >
            Analyze skill gaps
          </Button>
        </section>

        <section className="rounded-lg border border-border-subtle bg-surface-raised p-5 space-y-3">
          <h2 className="text-base font-semibold text-foreground">Career roadmap</h2>
          <TextField
            id="ai-goal"
            label="Career goal"
            value={goal}
            onChange={(e) => setGoal(e.target.value)}
            placeholder="e.g. Backend Engineer working with PostgreSQL"
          />
          <TextField
            id="ai-hours"
            label="Hours per week"
            type="number"
            value={hoursPerWeek}
            onChange={(e) => setHoursPerWeek(e.target.value)}
          />
          <Button
            type="button"
            disabled={pending}
            onClick={() =>
              runAction(() =>
                runCareerRoadmapAction({ goal, hoursPerWeek: Number(hoursPerWeek) }),
              )
            }
          >
            Generate roadmap
          </Button>
        </section>

        <section className="rounded-lg border border-border-subtle bg-surface-raised p-5 space-y-3">
          <h2 className="text-base font-semibold text-foreground">Job description analysis</h2>
          <TextArea
            id="ai-jd"
            label="Job description text"
            rows={3}
            value={jobDesc}
            onChange={(e) => setJobDesc(e.target.value)}
            placeholder="Paste a job description to extract required skills and missing info."
          />
          <Button
            type="button"
            disabled={pending}
            onClick={() => runAction(() => runJobAnalysisAction({ jobDescription: jobDesc }))}
          >
            Analyze description
          </Button>
        </section>

        <section className="rounded-lg border border-border-subtle bg-surface-raised p-5 space-y-3">
          <h2 className="text-base font-semibold text-foreground">Interview preparation</h2>
          <TextField
            id="ai-target-role"
            label="Target role"
            value={targetRole}
            onChange={(e) => setTargetRole(e.target.value)}
            placeholder="e.g. Frontend Engineer"
          />
          <Button
            type="button"
            disabled={pending}
            onClick={() => runAction(() => runInterviewPrepAction({ targetRole }))}
          >
            Generate practice questions
          </Button>
        </section>

        <section className="rounded-lg border border-border-subtle bg-surface-raised p-5 space-y-3">
          <h2 className="text-base font-semibold text-foreground">Resume bullet improvement</h2>
          <TextArea
            id="ai-bullets"
            label="Resume bullet points"
            rows={3}
            value={bulletsText}
            onChange={(e) => setBulletsText(e.target.value)}
            placeholder="Paste bullet points. Every suggestion must cite a source fact."
          />
          <Button
            type="button"
            disabled={pending}
            onClick={() => runAction(() => runResumeImprovementAction({ bulletsText }))}
          >
            Suggest bullet edits
          </Button>
        </section>
      </div>

      {resultJson && (
        <section className="rounded-lg border border-border-subtle bg-surface-raised p-5">
          <h2 className="text-base font-semibold text-foreground">Validated AI suggestion</h2>
          <pre className="mt-3 overflow-x-auto rounded-md border border-border-subtle bg-surface p-3 text-xs text-foreground">
            {resultJson}
          </pre>
        </section>
      )}
    </div>
  );
}
