"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { createBrowserSupabaseClient } from "@/lib/supabase/client";

interface RealtimeSyncProps {
  tables: string[];
  onSync?: () => void;
  refreshRouter?: boolean;
  pollIntervalMs?: number;
}

/**
 * Keeps open browser tabs/devices synchronized in real time via Supabase Realtime
 * plus focus/visibility refresh so changes made on any device reflect everywhere.
 */
export function RealtimeSync({
  tables,
  onSync,
  refreshRouter = true,
  pollIntervalMs = 0,
}: RealtimeSyncProps) {
  const router = useRouter();
  const onSyncRef = useRef(onSync);
  onSyncRef.current = onSync;

  const tablesKey = tables.join(",");

  useEffect(() => {
    const triggerSync = () => {
      if (onSyncRef.current) {
        onSyncRef.current();
      }
      if (refreshRouter) {
        router.refresh();
      }
    };

    const supabase = createBrowserSupabaseClient();
    const channel = supabase
      ? supabase.channel(`gc-sync-${tablesKey}-${Math.random().toString(36).slice(2, 8)}`)
      : null;

    if (channel) {
      for (const table of tables) {
        channel.on(
          "postgres_changes",
          { event: "*", schema: "public", table },
          () => {
            triggerSync();
          }
        );
      }
      channel.subscribe();
    }

    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        triggerSync();
      }
    };

    const handleFocus = () => {
      triggerSync();
    };

    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("focus", handleFocus);

    const timer =
      pollIntervalMs > 0
        ? window.setInterval(() => {
            if (document.visibilityState === "visible") {
              triggerSync();
            }
          }, pollIntervalMs)
        : null;

    return () => {
      if (supabase && channel) {
        supabase.removeChannel(channel);
      }
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("focus", handleFocus);
      if (timer !== null) {
        window.clearInterval(timer);
      }
    };
  }, [tablesKey, refreshRouter, pollIntervalMs, router, tables]);

  return null;
}
