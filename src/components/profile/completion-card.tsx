import type { CompletionResult } from "@/lib/profile/completion";
import { COMPLETION_RULES } from "@/lib/profile/completion";
import { SectionCard } from "@/components/layout/section-card";

/**
 * Shows the completion percentage and every rule with what counts. Nothing is hidden,
 * so the user can see exactly how the percentage is computed.
 */
export function CompletionCard({ result }: { result: CompletionResult }) {
  const doneKeys = new Set(result.completed.map((rule) => rule.key));

  return (
    <SectionCard
      heading="Profile completion"
      description="Computed from what is saved on your profile. Each item below counts once it is filled in."
    >
      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-2">
          <p className="text-2xl font-semibold text-foreground">{result.percent}% complete</p>
          <div
            role="progressbar"
            aria-label="Profile completion"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={result.percent}
            className="h-2 w-full overflow-hidden rounded-full bg-surface-muted"
          >
            <div className="h-full rounded-full bg-accent" style={{ width: `${result.percent}%` }} />
          </div>
        </div>

        <ul className="flex flex-col gap-3">
          {COMPLETION_RULES.map((rule) => {
            const done = doneKeys.has(rule.key);
            return (
              <li key={rule.key} className="flex flex-col gap-0.5 text-sm">
                <span className="font-medium text-foreground">
                  {rule.label}: <span className={done ? "text-success" : "text-foreground-muted"}>{done ? "Done" : "To do"}</span>
                </span>
                <span className="text-foreground-muted">Counts when: {rule.countsWhen}</span>
              </li>
            );
          })}
        </ul>
      </div>
    </SectionCard>
  );
}
