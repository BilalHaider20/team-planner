import { TASK_LIMIT, type Space, type Task, type TaskInput } from "./types.ts";

export class LimitError extends Error {
  constructor() {
    super(`This space already has ${TASK_LIMIT} tasks.`);
    this.name = "LimitError";
  }
}

export class NetworkError extends Error {
  constructor() {
    super("The server didn't respond. Check your connection and try again.");
    this.name = "NetworkError";
  }
}

// Overridable so the self-check can run fast and deterministic.
export const config = { delayMs: 1000, failRate: 0.2, random: Math.random };

const key = (space: Space) => `team-planner:tasks:${space}`;

function read(space: Space): Task[] {
  try {
    return JSON.parse(localStorage.getItem(key(space)) ?? "[]");
  } catch {
    return []; // corrupted storage: start empty rather than crash
  }
}

function write(space: Space, tasks: Task[]) {
  localStorage.setItem(key(space), JSON.stringify(tasks));
}

async function call<T>(fn: () => T): Promise<T> {
  await new Promise((r) => setTimeout(r, config.delayMs));
  if (config.random() < config.failRate) throw new NetworkError();
  return fn();
}

export const api = {
  list: (space: Space) => call(() => read(space)),

  create: (space: Space, input: TaskInput) =>
    call(() => {
      const tasks = read(space);
      if (tasks.length >= TASK_LIMIT) throw new LimitError();
      const task: Task = { ...input, id: crypto.randomUUID(), createdAt: Date.now() };
      write(space, [...tasks, task]);
      return task;
    }),

  update: (space: Space, id: string, patch: Partial<TaskInput>) =>
    call(() => {
      const tasks = read(space);
      const task = tasks.find((t) => t.id === id);
      if (!task) throw new Error("This task no longer exists.");
      const next = { ...task, ...patch };
      write(space, tasks.map((t) => (t.id === id ? next : t)));
      return next;
    }),

  remove: (space: Space, id: string) =>
    call(() => {
      write(space, read(space).filter((t) => t.id !== id));
    }),
};
