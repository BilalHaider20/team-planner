"use client";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useTasks } from "@/hooks/use-tasks";
import { api, LimitError } from "@/lib/api";
import { can } from "@/lib/permissions";
import {
  STATUS_LABEL,
  TASK_LIMIT,
  type Role,
  type Space,
  type Status,
  type Task,
  type TaskInput,
} from "@/lib/types";

const today = () => new Date().toISOString().slice(0, 10);

const statusStyle: Record<Status, string> = {
  todo: "bg-slate-100 text-slate-700",
  doing: "bg-amber-100 text-amber-800",
  done: "bg-[var(--space)]/10 text-[var(--space)]",
};

const selectCls =
  "h-9 rounded-md border border-[var(--line)] bg-white px-2 text-sm focus-visible:outline-2 focus-visible:outline-[var(--space)] disabled:opacity-60";

export function Planner() {
  const [space, setSpace] = useState<Space>("personal");
  const [role, setRole] = useState<Role>("owner");
  const effectiveRole: Role = space === "personal" ? "owner" : role;
  const perms = can(effectiveRole);

  const { state, reload, set } = useTasks(space);
  const tasks = state.kind === "ready" ? state.tasks : [];

  const [busy, setBusy] = useState<string | null>(null);
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const [editing, setEditing] = useState<Task | null>(null);
  const [title, setTitle] = useState("");
  const [due, setDue] = useState(""); // empty = today (no Date during prerender)

  // Runs one API mutation with busy state, success toast and a Retry on failure.
  async function run<T>(id: string, success: string, fn: () => Promise<T>, apply: (r: T) => void) {
    setBusy(id);
    try {
      apply(await fn());
      toast.success(success);
      return true;
    } catch (e) {
      if (e instanceof LimitError) setUpgradeOpen(true);
      else
        toast.error((e as Error).message, {
          action: { label: "Retry", onClick: () => run(id, success, fn, apply) },
        });
      return false;
    } finally {
      setBusy(null);
    }
  }

  async function addTask(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    if (tasks.length >= TASK_LIMIT) return setUpgradeOpen(true);
    const input: TaskInput = { title: title.trim(), dueDate: due || today(), status: "todo" };
    const ok = await run("new", "Task added", () => api.create(space, input), (t) =>
      set((ts) => [...ts, t]),
    );
    if (ok) setTitle("");
  }

  const update = (id: string, patch: Partial<TaskInput>, msg = "Task saved") =>
    run(id, msg, () => api.update(space, id, patch), (t) =>
      set((ts) => ts.map((x) => (x.id === id ? t : x))),
    );

  const remove = (id: string) =>
    run(id, "Task deleted", () => api.remove(space, id), () =>
      set((ts) => ts.filter((x) => x.id !== id)),
    );

  return (
    <div
      data-space={space}
      className="min-h-dvh bg-[var(--paper)] text-[var(--ink)] transition-colors duration-500"
    >
      <div className="h-1.5 bg-[var(--space)] transition-colors duration-500" />
      <main className="mx-auto max-w-2xl px-4 py-8 sm:py-12">
        <header className="mb-8">
          <h1 className="font-display text-4xl font-bold tracking-tight sm:text-5xl">
            Team Planner
          </h1>
          <p className="mt-2 text-slate-600">
            {space === "personal"
              ? "Your own tasks. Nobody else sees these."
              : "Shared with your team. What you can do depends on your role."}
          </p>
        </header>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div
            role="group"
            aria-label="Space"
            className="inline-flex rounded-full border border-[var(--line)] bg-white p-1"
          >
            {(["personal", "team"] as const).map((s) => (
              <button
                key={s}
                aria-pressed={space === s}
                onClick={() => setSpace(s)}
                className="flex-1 rounded-full px-5 py-2 text-sm font-medium capitalize transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--space)] aria-pressed:bg-[var(--space)] aria-pressed:text-white sm:flex-none"
              >
                {s}
              </button>
            ))}
          </div>

          {space === "team" && (
            <label className="flex items-center gap-2 text-sm">
              <span className="text-slate-600">Viewing as</span>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as Role)}
                className={selectCls}
              >
                <option value="owner">Owner (full access)</option>
                <option value="member">Member (can&apos;t delete)</option>
                <option value="guest">Guest (view only)</option>
              </select>
            </label>
          )}
        </div>

        {/* Capacity: the 5-task limit, always visible */}
        <div className="mt-6" aria-live="polite">
          <div className="flex gap-1.5" aria-hidden>
            {Array.from({ length: TASK_LIMIT }, (_, i) => (
              <div
                key={i}
                className={`h-2 flex-1 rounded-full transition-colors duration-300 ${
                  i < tasks.length ? "bg-[var(--space)]" : "bg-[var(--line)]"
                }`}
              />
            ))}
          </div>
          <p className="mt-2 text-sm text-slate-600">
            {state.kind === "ready"
              ? `${tasks.length} of ${TASK_LIMIT} tasks used on the free plan`
              : " "}
          </p>
        </div>

        {perms.create ? (
          <form onSubmit={addTask} className="mt-6 flex flex-col gap-2 sm:flex-row">
            <label className="sr-only" htmlFor="title">Task title</label>
            <Input
              id="title"
              placeholder="What needs doing?"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="h-10 flex-1 bg-white"
              maxLength={120}
            />
            <label className="sr-only" htmlFor="due">Due date</label>
            <Input
              id="due"
              type="date"
              value={due}
              onChange={(e) => setDue(e.target.value)}
              className="h-10 bg-white sm:w-40"
            />
            <Button
              type="submit"
              disabled={busy === "new" || state.kind !== "ready" || !title.trim()}
              className="h-10 bg-[var(--space)] hover:bg-[var(--space)]/90"
            >
              {busy === "new" ? "Adding…" : "Add task"}
            </Button>
          </form>
        ) : (
          <p className="mt-6 rounded-md border border-dashed border-[var(--line)] bg-white px-4 py-3 text-sm text-slate-600">
            Guests can view tasks but can&apos;t add or change them. Switch role to edit.
          </p>
        )}

        <section className="mt-6" aria-busy={state.kind === "loading"}>
          {state.kind === "loading" && (
            <ul className="space-y-2" aria-label="Loading tasks">
              {[0, 1, 2].map((i) => (
                <li key={i} className="h-16 animate-pulse rounded-lg bg-white/80" />
              ))}
            </ul>
          )}

          {state.kind === "error" && (
            <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-5">
              <p className="font-medium text-red-900">Couldn&apos;t load your tasks.</p>
              <p className="mt-1 text-sm text-red-800">{state.message}</p>
              <Button variant="outline" className="mt-4" onClick={reload}>
                Retry
              </Button>
            </div>
          )}

          {state.kind === "ready" && tasks.length === 0 && (
            <div className="rounded-lg border border-dashed border-[var(--line)] px-6 py-12 text-center">
              <p className="font-display text-xl font-semibold">
                No {space} tasks yet
              </p>
              <p className="mt-1 text-sm text-slate-600">
                {perms.create
                  ? "Add your first one above. You have room for five."
                  : "Nothing has been added to this space."}
              </p>
            </div>
          )}

          {state.kind === "ready" && tasks.length > 0 && (
            <ul className="space-y-2">
              {tasks.map((t) => (
                <TaskRow
                  key={t.id}
                  task={t}
                  perms={perms}
                  busy={busy === t.id}
                  onToggle={() =>
                    update(t.id, { status: t.status === "done" ? "todo" : "done" },
                      t.status === "done" ? "Task reopened" : "Task completed")
                  }
                  onStatus={(status) => update(t.id, { status })}
                  onEdit={() => setEditing(t)}
                  onDelete={() => remove(t.id)}
                />
              ))}
            </ul>
          )}
        </section>
      </main>

      <EditDialog
        task={editing}
        onClose={() => setEditing(null)}
        onSave={async (patch) => {
          if (editing && (await update(editing.id, patch))) setEditing(null);
        }}
        saving={!!editing && busy === editing.id}
      />

      <Dialog open={upgradeOpen} onOpenChange={setUpgradeOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle className="font-display text-2xl">Upgrade to add more tasks</DialogTitle>
            <DialogDescription>
              The free plan holds {TASK_LIMIT} tasks per space, and this space is full.
              Upgrade for unlimited tasks, or finish and delete one to make room.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setUpgradeOpen(false)}>
              Not now
            </Button>
            <Button
              className="bg-[var(--space)] hover:bg-[var(--space)]/90"
              onClick={() => {
                setUpgradeOpen(false);
                toast("Upgrades aren't available in this demo.");
              }}
            >
              Upgrade
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function TaskRow({
  task,
  perms,
  busy,
  onToggle,
  onStatus,
  onEdit,
  onDelete,
}: {
  task: Task;
  perms: ReturnType<typeof can>;
  busy: boolean;
  onToggle: () => void;
  onStatus: (s: Status) => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const done = task.status === "done";
  const overdue = !done && task.dueDate < today();
  return (
    <li
      className={`flex flex-wrap items-center gap-3 rounded-lg border border-[var(--line)] bg-white p-3 transition-opacity sm:flex-nowrap ${
        busy ? "opacity-50" : ""
      }`}
    >
      <input
        type="checkbox"
        checked={done}
        disabled={!perms.edit || busy}
        onChange={onToggle}
        aria-label={done ? `Reopen ${task.title}` : `Complete ${task.title}`}
        className="size-5 shrink-0 accent-[var(--space)]"
      />
      <div className="min-w-0 flex-1">
        <p className={`truncate font-medium ${done ? "text-slate-400 line-through" : ""}`}>
          {task.title}
        </p>
        <p className={`text-sm ${overdue ? "text-red-700" : "text-slate-500"}`}>
          {overdue ? "Overdue · " : "Due "}
          {new Date(task.dueDate + "T00:00").toLocaleDateString(undefined, {
            month: "short",
            day: "numeric",
            year: "numeric",
          })}
        </p>
      </div>
      <div className="flex w-full items-center gap-2 sm:w-auto">
        {perms.edit ? (
          <select
            aria-label="Status"
            value={task.status}
            disabled={busy}
            onChange={(e) => onStatus(e.target.value as Status)}
            className={`${selectCls} flex-1 sm:flex-none`}
          >
            {(Object.keys(STATUS_LABEL) as Status[]).map((s) => (
              <option key={s} value={s}>{STATUS_LABEL[s]}</option>
            ))}
          </select>
        ) : (
          <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${statusStyle[task.status]}`}>
            {STATUS_LABEL[task.status]}
          </span>
        )}
        {perms.edit && (
          <Button variant="ghost" size="sm" disabled={busy} onClick={onEdit}>
            Edit
          </Button>
        )}
        {perms.delete && (
          <Button
            variant="ghost"
            size="sm"
            disabled={busy}
            onClick={onDelete}
            className="text-red-700 hover:bg-red-50 hover:text-red-800"
          >
            Delete
          </Button>
        )}
      </div>
    </li>
  );
}

function EditDialog({
  task,
  onClose,
  onSave,
  saving,
}: {
  task: Task | null;
  onClose: () => void;
  onSave: (patch: TaskInput) => void;
  saving: boolean;
}) {
  return (
    <Dialog open={!!task} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        {task && (
          <form
            key={task.id}
            onSubmit={(e) => {
              e.preventDefault();
              const f = new FormData(e.currentTarget);
              const title = String(f.get("title")).trim();
              if (!title) return;
              onSave({ title, dueDate: String(f.get("dueDate")), status: f.get("status") as Status });
            }}
            className="space-y-4"
          >
            <DialogHeader>
              <DialogTitle className="font-display text-2xl">Edit task</DialogTitle>
              <DialogDescription>Change the title, due date or status.</DialogDescription>
            </DialogHeader>
            <label className="block space-y-1 text-sm">
              <span>Title</span>
              <Input name="title" defaultValue={task.title} required maxLength={120} />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block space-y-1 text-sm">
                <span>Due date</span>
                <Input name="dueDate" type="date" defaultValue={task.dueDate} required />
              </label>
              <label className="block space-y-1 text-sm">
                <span>Status</span>
                <select name="status" defaultValue={task.status} className={`${selectCls} w-full`}>
                  {(Object.keys(STATUS_LABEL) as Status[]).map((s) => (
                    <option key={s} value={s}>{STATUS_LABEL[s]}</option>
                  ))}
                </select>
              </label>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
              <Button type="submit" disabled={saving} className="bg-[var(--space)] hover:bg-[var(--space)]/90">
                {saving ? "Saving…" : "Save changes"}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
