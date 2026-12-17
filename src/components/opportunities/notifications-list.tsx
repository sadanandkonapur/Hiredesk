"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { markNotificationReadAction } from "@/features/opportunities/actions";
import type { NotificationRow } from "@/services/applications";

export function NotificationsList({ initialItems }: { initialItems: NotificationRow[] }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const unreadCount = initialItems.filter((n) => !n.read_at).length;

  function handleMarkRead(id: string) {
    setError(null);
    startTransition(async () => {
      const res = await markNotificationReadAction(id);
      if (res.status === "ok") {
        router.refresh();
      } else {
        setError(res.message);
      }
    });
  }

  return (
    <section
      aria-labelledby="notifications-heading"
      className="rounded-lg border border-border-subtle bg-surface-raised p-6"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h2 id="notifications-heading" className="text-lg font-semibold text-foreground">
          In-app notifications
        </h2>
        <span className="rounded-full border border-border-subtle bg-surface px-2.5 py-0.5 text-xs font-medium text-foreground-muted">
          {unreadCount} unread
        </span>
      </div>

      {error && (
        <p role="alert" className="mb-4 rounded-md border border-danger px-3 py-2 text-sm text-danger">
          {error}
        </p>
      )}

      {initialItems.length === 0 ? (
        <p className="text-sm text-foreground-muted">No notifications yet.</p>
      ) : (
        <ul className="divide-y divide-border-subtle rounded-md border border-border-subtle">
          {initialItems.map((item) => (
            <li
              key={item.id}
              className="flex flex-wrap items-start justify-between gap-3 px-4 py-3"
            >
              <div>
                <p className="text-sm font-semibold text-foreground">
                  {item.title}
                  {!item.read_at && (
                    <span className="ml-2 rounded-full bg-accent px-2 py-0.5 text-xs font-medium text-accent-foreground">
                      New
                    </span>
                  )}
                </p>
                <p className="mt-1 text-sm text-foreground-muted">{item.body}</p>
                <p className="mt-1 text-xs text-foreground-muted">
                  {new Date(item.created_at).toLocaleDateString("en-IN")}
                  {item.link && (
                    <>
                      {" · "}
                      <Link
                        href={item.link}
                        className="font-medium text-accent underline underline-offset-2"
                      >
                        View
                      </Link>
                    </>
                  )}
                </p>
              </div>
              {!item.read_at && (
                <Button
                  type="button"
                  variant="secondary"
                  onClick={() => handleMarkRead(item.id)}
                  disabled={pending}
                >
                  Mark read
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
