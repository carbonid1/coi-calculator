import { useCallback, useEffect, useRef, useState } from "react";

import {
  normalizeGameStateSnapshot,
  type GameStateConnectionStatus,
  type GameStateDataSource,
  type GameStateSnapshot,
} from "../game-state";
import { startGameStatePolling } from "../helpers/game-state-polling/game-state-polling";

export interface GameStateResult {
  error: string | null;
  exportedAtUtc: string | null;
  isFresh: boolean;
  revision: string | null;
  snapshot: GameStateSnapshot | null;
  source: GameStateDataSource;
  status: GameStateConnectionStatus;
}

const GAME_STATE_CACHE_KEY = "coi-game-state-last-valid-v1";
const FRESHNESS_WINDOW_MS = 20_000;

const isSnapshotFresh = (exportedAtUtc: string) => (
  Date.now() - Date.parse(exportedAtUtc) < FRESHNESS_WINDOW_MS
);

export const getInitialRefreshAt = ({ snapshot, source, status, isFresh }: GameStateResult) => {
  if (!snapshot || source !== "live" || status !== "available" || !isFresh) return undefined;
  const capturedAt = Date.parse(snapshot.exportedAtUtc);
  const age = Date.now() - capturedAt;

  return age >= 0 && age < FRESHNESS_WINDOW_MS ? capturedAt : undefined;
};

const readSnapshotText = () => {
  try {
    return window.localStorage.getItem(GAME_STATE_CACHE_KEY);
  } catch {
    return null;
  }
};

const decodeSnapshot = (text: string) => {
  try {
    return normalizeGameStateSnapshot(JSON.parse(text));
  } catch {
    return null;
  }
};

const writeCachedSnapshot = (snapshot: GameStateSnapshot, cached?: string | null) => {
  try {
    const text = JSON.stringify(snapshot);

    if (text !== cached) window.localStorage.setItem(GAME_STATE_CACHE_KEY, text);
  } catch {
    // An older factory must never outlive a snapshot that could not be saved.
    try {
      window.localStorage.removeItem(GAME_STATE_CACHE_KEY);
    } catch {}
  }
};

const deferUntilIdle = (run: () => void) => {
  if (typeof window.requestIdleCallback === "function") {
    const handle = window.requestIdleCallback(run, { timeout: 5_000 });

    return () => window.cancelIdleCallback(handle);
  }
  const handle = window.setTimeout(run, 1_000);

  return () => window.clearTimeout(handle);
};

export const startSnapshotCache = (
  initialSnapshot: GameStateSnapshot | null,
  restore: (snapshot: GameStateSnapshot) => void,
) => {
  const state: { pending: GameStateSnapshot | null; cancel: (() => void) | null } = {
    pending: initialSnapshot,
    cancel: null,
  };
  const flush = (cached?: string | null) => {
    const { pending } = state;

    state.cancel = null;
    state.pending = null;
    if (pending) {
      writeCachedSnapshot(pending, cached);
    } else if (cached) {
      const snapshot = decodeSnapshot(cached);

      if (snapshot) restore(snapshot);
    }
  };
  // A sync that beats the startup timer replaces the server snapshot in the same queue.
  const timer = window.setTimeout(() => flush(readSnapshotText()), 0);

  state.cancel = () => window.clearTimeout(timer);
  return {
    schedule: (snapshot: GameStateSnapshot) => {
      state.pending = snapshot;
      state.cancel ??= deferUntilIdle(() => flush());
    },
    dispose: () => {
      state.cancel?.();
      state.cancel = null;
      state.pending = null;
    },
  };
};

const readErrorMessage = async (response: Response): Promise<string | null> => {
  try {
    const body: unknown = await response.json();

    return typeof body === "object" && body !== null && "error" in body
      && typeof body.error === "string" && body.error.length > 0
      ? body.error.slice(0, 200)
      : null;
  } catch {
    return null;
  }
};

/**
 * A cached factory fills in while live data is unavailable. It never replaces
 * live data, and it keeps the reason the server gave for a failed first sync.
 */
export const withCachedSnapshot = (
  current: GameStateResult,
  cachedSnapshot: GameStateSnapshot,
): GameStateResult => {
  if (current.snapshot) return current;
  const failed = current.status === "missing" || current.status === "error";

  return {
    error: failed ? current.error : null,
    exportedAtUtc: cachedSnapshot.exportedAtUtc,
    isFresh: false,
    revision: null,
    snapshot: cachedSnapshot,
    source: "cached",
    status: failed ? current.status : "loading",
  };
};

export const useGameState = (initialResult: GameStateResult) => {
  const [result, setResult] = useState(initialResult);
  const [isSyncing, setIsSyncing] = useState(false);
  const pollingRef = useRef<ReturnType<typeof startGameStatePolling> | null>(null);
  const initialResultRef = useRef(initialResult);
  const revisionRef = useRef(initialResult.revision);
  const syncNow = useCallback(() => pollingRef.current?.refreshNow(), []);

  useEffect(() => {
    const lifecycle = {
      isActive: true,
    };
    const cache = startSnapshotCache(initialResultRef.current.snapshot, snapshot => {
      setResult(current => withCachedSnapshot(current, snapshot));
    });

    const setUnavailable = (status: "missing" | "error", error: string | null = null) => {
      if (!lifecycle.isActive) return;

      setResult(current => ({
        error,
        exportedAtUtc: current.exportedAtUtc,
        isFresh: false,
        revision: current.revision,
        snapshot: current.snapshot,
        source: current.snapshot ? "cached" : "none",
        status,
      }));
    };

    const refresh = async (signal: AbortSignal) => {
      try {
        const currentRevision = revisionRef.current;
        const response = await fetch("/api/game-state", {
          cache: "no-store",
          headers: currentRevision
            ? { "If-None-Match": JSON.stringify(currentRevision) }
            : undefined,
          signal,
        });

        if (!lifecycle.isActive || signal.aborted) return;

        if (response.status === 304) {
          const exportedAtUtc = response.headers.get("X-CoI-Exported-At-Utc");

          if (!exportedAtUtc || Number.isNaN(Date.parse(exportedAtUtc))) {
            setUnavailable("error");
            return;
          }

          if (lifecycle.isActive) {
            const isFresh = isSnapshotFresh(exportedAtUtc);

            setResult(current => {
              if (!current.snapshot) return current;
              if (
                current.error === null
                && current.exportedAtUtc === exportedAtUtc
                && current.isFresh === isFresh
                && current.source === "live"
                && current.status === "available"
              ) return current;

              return {
                ...current,
                error: null,
                exportedAtUtc,
                isFresh,
                source: "live",
                status: "available",
              };
            });
          }
          return;
        }

        if (response.status === 404) {
          setUnavailable("missing", await readErrorMessage(response));
          return;
        }

        if (!response.ok) {
          setUnavailable("error", await readErrorMessage(response));
          return;
        }

        const value: unknown = await response.json();

        if (!lifecycle.isActive || signal.aborted) return;
        const snapshot = normalizeGameStateSnapshot(value);

        if (!snapshot) {
          setUnavailable("error");
          return;
        }

        const revision = response.headers.get("X-CoI-Snapshot-Revision")
          ?? snapshot.exportedAtUtc;
        const snapshotChanged = revisionRef.current !== revision;

        revisionRef.current = revision;
        if (lifecycle.isActive) {
          const isFresh = isSnapshotFresh(snapshot.exportedAtUtc);

          setResult(current => {
            if (
              current.error === null
              && current.exportedAtUtc === snapshot.exportedAtUtc
              && current.isFresh === isFresh
              && current.revision === revision
              && current.source === "live"
              && current.status === "available"
            ) return current;

            return {
              error: null,
              exportedAtUtc: snapshot.exportedAtUtc,
              isFresh,
              revision,
              snapshot: current.revision === revision && current.snapshot
                ? current.snapshot
                : snapshot,
              source: "live",
              status: "available",
            };
          });
          if (snapshotChanged) cache.schedule(snapshot);
        }
      } catch {
        if (!lifecycle.isActive || signal.aborted) return;
        setUnavailable("error");
      }
    };

    const polling = startGameStatePolling({
      refresh,
      lastRefreshAt: getInitialRefreshAt(initialResultRef.current),
      isVisible: () => document.visibilityState !== "hidden",
      onError: () => setUnavailable("error"),
      onRefreshingChange: setIsSyncing,
    });

    pollingRef.current = polling;
    document.addEventListener("visibilitychange", polling.visibilityChanged);

    return () => {
      lifecycle.isActive = false;
      cache.dispose();
      pollingRef.current = null;
      polling.dispose();
      document.removeEventListener("visibilitychange", polling.visibilityChanged);
    };
  }, []);

  return { ...result, isSyncing, syncNow };
};
