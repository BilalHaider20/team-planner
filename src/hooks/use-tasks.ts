"use client";
import { useEffect, useState } from "react";
import { api } from "@/lib/api";
import type { Space, Task } from "@/lib/types";

type State =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "ready"; tasks: Task[] };

export function useTasks(space: Space) {
  const [attempt, setAttempt] = useState(0);
  // Results are tagged with the request they answer, so switching space or retrying shows loading.
  const [result, setResult] = useState<{ key: string; state: State } | null>(null);
  const key = `${space}:${attempt}`;

  useEffect(() => {
    let alive = true; // ignore a stale response after switching spaces
    api.list(space).then(
      (tasks) => alive && setResult({ key, state: { kind: "ready", tasks } }),
      (e: Error) => alive && setResult({ key, state: { kind: "error", message: e.message } }),
    );
    return () => {
      alive = false;
    };
  }, [space, key]);

  const state: State = result?.key === key ? result.state : { kind: "loading" };

  // Apply a confirmed server result to the local list.
  const set = (fn: (tasks: Task[]) => Task[]) =>
    setResult((r) =>
      r && r.state.kind === "ready" ? { ...r, state: { ...r.state, tasks: fn(r.state.tasks) } } : r,
    );

  return { state, reload: () => setAttempt((n) => n + 1), set };
}
