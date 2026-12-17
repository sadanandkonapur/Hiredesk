"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { scheduleInterviewAction } from "@/features/recruiter/interview-actions";
import {
  DEFAULT_TIMEZONE,
  formatInterviewTime,
  INTERVIEW_FORMATS,
  type InterviewFormat,
} from "@/lib/validations/interviews";
import type { InterviewRow } from "@/services/interviews";

export function CandidateInterviewsSection({
  organizationId,
  applicationId,
  interviews,
}: {
  organizationId: string;
  applicationId: string;
  interviews: InterviewRow[];
}) {
  const router = useRouter();
  const [dateTimeLocal, setDateTimeLocal] = useState("");
  const [durationMinutes, setDurationMinutes] = useState(45);
  const [format, setFormat] = useState<InterviewFormat>("video");
  const [locationOrLink, setLocationOrLink] = useState("");
  const [timeZone, setTimeZone] = useState(DEFAULT_TIMEZONE);
  const [status, setStatus] = useState<{
    kind: "ok" | "error";
    text: string;
    warning?: string | null;
  } | null>(null);
  const [pending, startTransition] = useTransition();

  function handleSchedule(e: React.FormEvent) {
    e.preventDefault();
    setStatus(null);
    const parsedDate = new Date(dateTimeLocal);
    if (Number.isNaN(parsedDate.getTime())) {
      setStatus({ kind: "error", text: "Choose a valid date and time." });
      return;
    }

    startTransition(async () => {
      const res = await scheduleInterviewAction({
        organizationId,
        applicationId,
        scheduledAtUtc: parsedDate.toISOString(),
        durationMinutes,
        format,
        locationOrLink,
        interviewerIds: [],
      });
      setStatus({ kind: res.status, text: res.message, warning: res.warning });
      if (res.status === "ok") {
        setDateTimeLocal("");
        setLocationOrLink("");
        router.refresh();
      }
    });
  }

  return (
    <section
      aria-labelledby="interviews-heading"
      className="rounded-lg border border-border-subtle bg-surface-raised p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="interviews-heading" className="text-base font-semibold text-foreground">
          Interviews ({interviews.length})
        </h2>
        <label className="flex items-center gap-2 text-xs text-foreground-muted">
          Display timezone
          <select
            value={timeZone}
            onChange={(e) => setTimeZone(e.target.value)}
            className="rounded-md border border-border-control bg-surface px-2 py-1 text-xs text-foreground"
          >
            <option value="Asia/Kolkata">Asia/Kolkata (IST)</option>
            <option value="UTC">UTC</option>
            <option value="America/New_York">America/New_York</option>
            <option value="Europe/London">Europe/London</option>
          </select>
        </label>
      </div>
      <p className="mt-1 text-xs text-foreground-muted">
        Times are stored in UTC and displayed in your selected timezone. Overlapping interviewer
        schedules show a warning without blocking.
      </p>

      {status && (
        <div className="mt-3 space-y-2">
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
          {status.warning && (
            <p role="alert" className="rounded-md border border-danger bg-surface px-3 py-2 text-xs text-danger">
              {status.warning}
            </p>
          )}
        </div>
      )}

      <form onSubmit={handleSchedule} className="mt-4 grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="interview-datetime" className="block text-xs font-medium text-foreground">
            Date &amp; time
          </label>
          <input
            id="interview-datetime"
            type="datetime-local"
            required
            value={dateTimeLocal}
            onChange={(e) => setDateTimeLocal(e.target.value)}
            className="mt-1 w-full rounded-md border border-border-control bg-surface px-3 py-2 text-sm text-foreground"
          />
        </div>
        <div>
          <label htmlFor="interview-duration" className="block text-xs font-medium text-foreground">
            Duration (minutes)
          </label>
          <input
            id="interview-duration"
            type="number"
            min={15}
            max={240}
            value={durationMinutes}
            onChange={(e) => setDurationMinutes(Number(e.target.value))}
            className="mt-1 w-full rounded-md border border-border-control bg-surface px-3 py-2 text-sm text-foreground"
          />
        </div>
        <div>
          <label htmlFor="interview-format" className="block text-xs font-medium text-foreground">
            Format
          </label>
          <select
            id="interview-format"
            value={format}
            onChange={(e) => setFormat(e.target.value as InterviewFormat)}
            className="mt-1 w-full rounded-md border border-border-control bg-surface px-3 py-2 text-sm text-foreground"
          >
            {INTERVIEW_FORMATS.map((f) => (
              <option key={f} value={f}>
                {f}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="interview-location" className="block text-xs font-medium text-foreground">
            Meeting link or location
          </label>
          <input
            id="interview-location"
            type="text"
            required
            maxLength={500}
            value={locationOrLink}
            onChange={(e) => setLocationOrLink(e.target.value)}
            placeholder="https://meet.example.com/room or Office address"
            className="mt-1 w-full rounded-md border border-border-control bg-surface px-3 py-2 text-sm text-foreground"
          />
        </div>
        <div className="sm:col-span-2">
          <button
            type="submit"
            disabled={pending}
            className="rounded-md bg-accent px-4 py-2 text-sm font-medium text-accent-foreground disabled:opacity-60"
          >
            {pending ? "Scheduling…" : "Schedule interview"}
          </button>
        </div>
      </form>

      {interviews.length > 0 && (
        <ul className="mt-4 space-y-2">
          {interviews.map((iv) => (
            <li key={iv.id} className="rounded-md border border-border-subtle bg-surface p-3">
              <p className="text-sm font-semibold text-foreground">
                {formatInterviewTime(iv.scheduled_at, timeZone)} ({iv.duration_minutes} min ·{" "}
                {iv.format})
              </p>
              <p className="mt-1 break-all text-xs text-foreground-muted">
                {iv.location_or_link} · Status: {iv.status}
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
