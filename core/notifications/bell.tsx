"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Bell } from "lucide-react";
import { createClient } from "@/core/supabase/client";
import { markAllNotificationsRead } from "@/core/alerts/actions";
import { dateTime } from "@/core/metrics/format";
import { cn } from "@/core/lib/utils";
import { ToastStack, type Toast } from "@/core/notifications/toasts";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/core/ui/dropdown-menu";

type Note = {
  id: number;
  title: string;
  body: string | null;
  link: string | null;
  created_at: string;
  read_at: string | null;
};

/** Bell in the top bar: latest notifications, unread count, updates live. */
export function NotificationBell({ userId }: { userId: string }) {
  const [notes, setNotes] = useState<Note[]>([]);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const dismiss = useCallback(
    (id: number) => setToasts((prev) => prev.filter((t) => t.id !== id)),
    [],
  );
  const unread = notes.filter((n) => !n.read_at).length;

  const load = useCallback(async () => {
    const supabase = createClient();
    const { data } = await supabase
      .from("notifications")
      .select("id, title, body, link, created_at, read_at")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(12);
    setNotes(data ?? []);
  }, [userId]);

  useEffect(() => {
    // Initial fetch, then live updates; RLS limits both to this user's notifications.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
    const supabase = createClient();
    let cancelled = false;
    let channel: ReturnType<typeof supabase.channel> | null = null;

    (async () => {
      // Realtime checks each subscription against the user's permissions, so it must carry the
      // user's access token. Without it the subscription is silently refused.
      const { data } = await supabase.auth.getSession();
      if (data.session)
        await supabase.realtime.setAuth(data.session.access_token);
      if (cancelled) return;
      channel = supabase
        .channel(`notifications:${userId}`)
        .on(
          "postgres_changes",
          {
            event: "INSERT",
            schema: "public",
            table: "notifications",
            filter: `user_id=eq.${userId}`,
          },
          (payload) => {
            const note = payload.new as Note;
            setNotes((prev) =>
              prev.some((n) => n.id === note.id)
                ? prev
                : [note, ...prev].slice(0, 12),
            );
            // Pop up only what arrives live, at most three at a time.
            setToasts((prev) =>
              prev.some((t) => t.id === note.id)
                ? prev
                : [
                    ...prev,
                    {
                      id: note.id,
                      title: note.title,
                      body: note.body,
                      link: note.link,
                    },
                  ].slice(-3),
            );
          },
        )
        .subscribe();
    })();

    // Keep the token current as it refreshes.
    const { data: authSub } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        if (session) void supabase.realtime.setAuth(session.access_token);
      },
    );

    // Safety net: refresh when the tab regains focus and once a minute.
    const onFocus = () => void load();
    window.addEventListener("focus", onFocus);
    const timer = window.setInterval(() => void load(), 60_000);

    return () => {
      cancelled = true;
      authSub.subscription.unsubscribe();
      window.removeEventListener("focus", onFocus);
      window.clearInterval(timer);
      if (channel) void supabase.removeChannel(channel);
    };
  }, [userId, load]);

  return (
    <>
      <ToastStack toasts={toasts} onDismiss={dismiss} />
      <DropdownMenu onOpenChange={(open) => open && void load()}>
        <DropdownMenuTrigger
          className="relative flex size-9 items-center justify-center rounded-md outline-none hover:bg-accent focus-visible:ring-[3px] focus-visible:ring-ring/50"
          aria-label={
            unread ? `Notifications, ${unread} unread` : "Notifications"
          }
        >
          <Bell className="size-4" />
          {unread > 0 && (
            <span className="absolute top-1 right-1 flex min-w-4 items-center justify-center rounded-full bg-warn px-1 text-[10px] leading-4 font-semibold text-black tabular">
              {unread > 9 ? "9+" : unread}
            </span>
          )}
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-80 p-0">
          <div className="flex items-center justify-between px-3 py-2">
            <DropdownMenuLabel className="p-0 text-sm text-foreground">
              Notifications
            </DropdownMenuLabel>
            {unread > 0 && (
              <button
                type="button"
                className="text-xs text-primary hover:underline"
                onClick={async () => {
                  await markAllNotificationsRead();
                  setNotes((prev) =>
                    prev.map((n) => ({
                      ...n,
                      read_at: n.read_at ?? new Date().toISOString(),
                    })),
                  );
                }}
              >
                Mark all read
              </button>
            )}
          </div>
          <DropdownMenuSeparator className="m-0" />
          {notes.length === 0 ? (
            <p className="px-3 py-6 text-center text-sm text-muted-foreground">
              No notifications yet. Alerts you set up will appear here.
            </p>
          ) : (
            <div className="max-h-96 overflow-y-auto py-1">
              {notes.map((n) => (
                <DropdownMenuItem key={n.id} asChild className="items-start">
                  <Link
                    href={n.link ?? "/alerts"}
                    className="grid gap-0.5 px-3 py-2"
                  >
                    <span className="flex items-center gap-2 text-sm font-medium">
                      <span
                        className={cn(
                          "size-1.5 shrink-0 rounded-full",
                          n.read_at ? "bg-transparent" : "bg-warn",
                        )}
                      />
                      {n.title}
                    </span>
                    {n.body && (
                      <span className="pl-3.5 text-xs whitespace-normal text-muted-foreground">
                        {n.body}
                      </span>
                    )}
                    <span className="pl-3.5 text-[11px] text-muted-foreground tabular">
                      {dateTime(n.created_at)}
                    </span>
                  </Link>
                </DropdownMenuItem>
              ))}
            </div>
          )}
          <DropdownMenuSeparator className="m-0" />
          <DropdownMenuItem
            asChild
            className="justify-center rounded-none py-2 text-sm"
          >
            <Link href="/alerts">Manage alerts</Link>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </>
  );
}
