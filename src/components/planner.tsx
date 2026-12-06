"use client";
import { useRef, useState } from "react";
import { toast } from "sonner";
import {
  AlertTriangle,
  CalendarDays,
  Check,
  ChevronDown,
  ClipboardList,
  Crown,
  Eye,
  Loader2,
  Lock,
  PenLine,
  Pencil,
  Plus,
  RotateCw,
  Sparkles,
  Trash2,
  User,
  Users,
} from "lucide-react";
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
const STATUSES = Object.keys(STATUS_LABEL) as Status[];

const statusDot: Record<Status, string> = {
  todo: "bg-slate-400",
  doing: "bg-amber-500",
  done: "bg-[var(--space)]",
};
const statusPill: Record<Status, string> = {
  todo: "bg-slate-100 text-slate-700",
  doing: "bg-amber-50 text-amber-800",
  done: "bg-[color-mix(in_oklab,var(--space)_12%,white)] text-[var(--space)]",
};

const ROLES: { id: Role; label: string; icon: typeof Crown; hint: string }[] = [
  { id: "owner", label: "Owner", icon: Crown, hint: "Can add, edit, complete and delete tasks." },
  { id: "member", label: "Member", icon: PenLine, hint: "Can add, edit and complete tasks, but not delete them." },
  { id: "guest", label: "Guest", icon: Eye, hint: "Can only view tasks." },
];

const focusRing =
  "outline-none focus-visible:ring-2 focus-visible:ring-[var(--space)] focus-visible:ring-offset-2";
const spaceBtn = "bg-[var(--space)] text-white hover:bg-[var(--space)]/90";

export function Planner() {
  const [space, setSpace] = useState<Space>("personal");
  const [role, setRole] = useState<Role>("owner");
  const effectiveRole: Role = space === "personal" ? "owner" : role;
  const perms = can(effectiveRole);

  const { state, reload, set } = useTasks(space);
  const tasks = state.kind === "ready" ? state.tasks : [];
  const full = tasks.length >= TASK_LIMIT;

  const [busy, setBusy] = useState<string | null>(null);
  const [leaving, setLeaving] = useState<string | null>(null);
  const [upgradeOpen, setUpgradeOpen] = useState(false);
  const [editing, setEditing] = useState<Task | null>(null);
  const [title, setTitle] = useState("");
  const [due, setDue] = useState(""); // empty = today (no Date during prerender)
  const titleRef = useRef<HTMLInputElement>(null);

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
    if (full) return setUpgradeOpen(true);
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

  // Collapse the row first, then drop it from the list.
  const remove = (id: string) =>
    run(id, "Task deleted", () => api.remove(space, id), () => {
      setLeaving(id);
      setTimeout(() => {
        set((ts) => ts.filter((x) => x.id !== id));
        setLeaving(null);
      }, 280);
    });

  const counts = STATUSES.map((s) => [s, tasks.filter((t) => t.status === s).length] as const);

  return (
    <div
      data-space={space}
      className="relative min-h-dvh overflow-hidden bg-[var(--paper)] text-[var(--ink)]"
    >
      {/* Soft glow in the space color; background-color transitions, gradients don't */}
      <div
        aria-hidden
        className="pointer-events-none absolute -top-40 left-1/2 h-96 w-[48rem] -translate-x-1/2 rounded-full bg-[var(--space)] opacity-[0.13] blur-3xl transition-colors duration-700"
      />

      <main className="relative mx-auto max-w-2xl px-4 pb-16 pt-6 sm:pt-10">
        <header className="flex items-center gap-3 animate-in fade-in slide-in-from-bottom-3 duration-500 fill-mode-both">
          <div className="grid size-10 place-items-center rounded-xl bg-[var(--space)] text-white shadow-lg shadow-[var(--space)]/25 transition-colors duration-500">
            <ClipboardList className="size-5" />
          </div>
          <div>
            <p className="font-display text-lg font-bold leading-none tracking-tight">Team Planner</p>
            <p className="mt-1 text-xs text-slate-500">Plan what matters, one space at a time</p>
          </div>
        </header>

        <section className="mt-10 animate-in fade-in slide-in-from-bottom-3 duration-500 fill-mode-both delay-75">
          <h1
            key={space}
            className="font-display text-5xl font-bold tracking-tight animate-in fade-in slide-in-from-bottom-2 duration-500 sm:text-6xl"
          >
            {space === "personal" ? "My tasks" : "Team tasks"}
          </h1>
          <p key={`${space}-sub`} className="mt-2 max-w-md text-slate-600 animate-in fade-in duration-700">
            {space === "personal"
              ? "Private to you. Nothing here shows up in the team space."
              : "Shared with everyone on the team. Your role decides what you can change."}
          </p>

          <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <Segmented
              label="Space"
              value={space}
              onChange={(v) => setSpace(v as Space)}
              options={[
                { id: "personal", label: "Personal", icon: User },
                { id: "team", label: "Team", icon: Users },
              ]}
            />
            {space === "team" && (
              <div className="animate-in fade-in slide-in-from-right-4 duration-300">
                <Segmented
                  label="Viewing as"
                  value={role}
                  onChange={(v) => setRole(v as Role)}
                  options={ROLES}
                  small
                />
              </div>
            )}
          </div>
          {space === "team" && (
            <p key={role} className="mt-2 text-sm text-slate-500 animate-in fade-in duration-300 sm:text-right">
              {ROLES.find((r) => r.id === role)!.hint}
            </p>
          )}
        </section>

        {/* Capacity and status summary */}
        <section className="mt-8 rounded-2xl border border-white/70 bg-white/70 p-4 shadow-sm backdrop-blur animate-in fade-in slide-in-from-bottom-3 duration-500 fill-mode-both delay-150 sm:p-5">
          <div className="flex items-baseline justify-between gap-2">
            <p className="text-sm font-medium" aria-live="polite">
              {state.kind === "ready" ? (
                <>
                  <span className="font-display text-2xl font-bold tabular-nums">{tasks.length}</span>
                  <span className="text-slate-500"> of {TASK_LIMIT} tasks used</span>
                </>
              ) : (
                <span className="text-slate-400">{state.kind === "loading" ? "Counting tasks" : "Task count unavailable"}</span>
              )}
            </p>
            {full && (
              <button
                onClick={() => setUpgradeOpen(true)}
                className={`inline-flex items-center gap-1 rounded-full bg-[var(--space)]/10 px-3 py-1 text-xs font-semibold text-[var(--space)] transition hover:bg-[var(--space)]/15 animate-in zoom-in-90 fade-in ${focusRing}`}
              >
                <Sparkles className="size-3.5" /> Upgrade for more
              </button>
            )}
          </div>
          <div className="mt-3 flex gap-1.5" aria-hidden>
            {Array.from({ length: TASK_LIMIT }, (_, i) => (
              <div key={i} className="h-2 flex-1 overflow-hidden rounded-full bg-slate-200/80">
                <div
                  className={`h-full origin-left rounded-full bg-[var(--space)] transition-transform duration-500 ease-out ${
                    i < tasks.length ? "scale-x-100" : "scale-x-0"
                  }`}
                  style={{ transitionDelay: `${i * 60}ms` }}
                />
              </div>
            ))}
          </div>
          <ul className={`mt-4 flex flex-wrap gap-2 text-xs transition-opacity duration-300 ${state.kind === "ready" ? "" : "opacity-40"}`}>
            {counts.map(([s, n]) => (
              <li key={s} className="inline-flex items-center gap-1.5 rounded-full bg-slate-100/80 px-2.5 py-1 text-slate-600">
                <span className={`size-2 rounded-full ${statusDot[s]}`} />
                {STATUS_LABEL[s]}
                <span className="font-semibold tabular-nums text-[var(--ink)]">{n}</span>
              </li>
            ))}
          </ul>
        </section>

        {/* Add task */}
        <section className="mt-4 animate-in fade-in slide-in-from-bottom-3 duration-500 fill-mode-both delay-200">
          {perms.create ? (
            <form
              onSubmit={addTask}
              className="flex flex-col gap-2 rounded-2xl border border-[var(--line)] bg-white p-2 shadow-sm transition-shadow focus-within:shadow-md focus-within:ring-2 focus-within:ring-[var(--space)]/30 sm:flex-row sm:items-center"
            >
              <label className="sr-only" htmlFor="title">Task title</label>
              <Input
                ref={titleRef}
                id="title"
                placeholder="What needs doing?"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="h-11 flex-1 border-0 bg-transparent text-base shadow-none focus-visible:ring-0"
                maxLength={120}
              />
              <div className="flex gap-2">
                <label className="sr-only" htmlFor="due">Due date</label>
                <Input
                  id="due"
                  type="date"
                  value={due}
                  onChange={(e) => setDue(e.target.value)}
                  className="h-11 flex-1 bg-slate-50 sm:w-40 sm:flex-none"
                />
                <Button
                  type="submit"
                  disabled={busy === "new" || state.kind !== "ready" || !title.trim()}
                  className={`h-11 gap-1.5 rounded-xl px-4 transition active:scale-95 ${spaceBtn}`}
                >
                  {busy === "new" ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : full ? (
                    <Lock className="size-4" />
                  ) : (
                    <Plus className="size-4" />
                  )}
                  {busy === "new" ? "Adding" : "Add task"}
                </Button>
              </div>
            </form>
          ) : (
            <p className="flex items-center gap-2 rounded-2xl border border-dashed border-[var(--line)] bg-white/60 px-4 py-3 text-sm text-slate-600">
              <Eye className="size-4 shrink-0 text-slate-400" />
              You&apos;re viewing as a guest, so you can see tasks but not change them.
            </p>
          )}
        </section>

        {/* Task list and its states */}
        <section className="mt-6" aria-busy={state.kind === "loading"}>
          {state.kind === "loading" && (
            <ul className="space-y-2" aria-label="Loading tasks">
              {[0, 1, 2].map((i) => (
                <li key={i} className="relative h-[68px] overflow-hidden rounded-2xl bg-white/70">
                  <div className="absolute inset-0 -translate-x-full animate-shimmer bg-gradient-to-r from-transparent via-white to-transparent" />
                  <div className="flex h-full items-center gap-3 px-4">
                    <div className="size-6 rounded-full bg-slate-200" />
                    <div className="flex-1 space-y-2">
                      <div className="h-3 w-1/2 rounded bg-slate-200" />
                      <div className="h-2.5 w-1/4 rounded bg-slate-100" />
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          )}

          {state.kind === "error" && (
            <div
              role="alert"
              className="flex flex-col items-center rounded-2xl border border-red-200 bg-red-50/80 px-6 py-10 text-center animate-in fade-in zoom-in-95 duration-300"
            >
              <div className="grid size-12 place-items-center rounded-full bg-red-100 text-red-600">
                <AlertTriangle className="size-6" />
              </div>
              <p className="mt-4 font-display text-xl font-semibold text-red-950">Couldn&apos;t load your tasks</p>
              <p className="mt-1 max-w-sm text-sm text-red-800">{state.message}</p>
              <Button variant="outline" className="group mt-5 gap-2 bg-white" onClick={reload}>
                <RotateCw className="size-4 transition-transform duration-500 group-hover:rotate-180" />
                Try again
              </Button>
            </div>
          )}

          {state.kind === "ready" && tasks.length === 0 && (
            <div className="flex flex-col items-center rounded-2xl border-2 border-dashed border-[var(--line)] px-6 py-14 text-center animate-in fade-in zoom-in-95 duration-500">
              <div className="grid size-16 animate-float place-items-center rounded-2xl bg-[color-mix(in_oklab,var(--space)_12%,white)] text-[var(--space)]">
                <ClipboardList className="size-8" />
              </div>
              <p className="mt-5 font-display text-2xl font-semibold">No {space} tasks yet</p>
              <p className="mt-1 text-sm text-slate-600">
                {perms.create
                  ? `Add your first one above. This space holds up to ${TASK_LIMIT}.`
                  : "Nothing has been added to this space yet."}
              </p>
              {perms.create && (
                <Button
                  variant="outline"
                  className="mt-5 gap-1.5 bg-white"
                  onClick={() => titleRef.current?.focus()}
                >
                  <Plus className="size-4" /> Add a task
                </Button>
              )}
            </div>
          )}

          {state.kind === "ready" && tasks.length > 0 && (
            <ul className="space-y-2">
              {tasks.map((t, i) => (
                <TaskRow
                  key={t.id}
                  index={i}
                  task={t}
                  perms={perms}
                  busy={busy === t.id}
                  leaving={leaving === t.id}
                  onToggle={() =>
                    update(
                      t.id,
                      { status: t.status === "done" ? "todo" : "done" },
                      t.status === "done" ? "Task reopened" : "Task completed",
                    )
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
        space={space}
        task={editing}
        onClose={() => setEditing(null)}
        onSave={async (patch) => {
          if (editing && (await update(editing.id, patch))) setEditing(null);
        }}
        saving={!!editing && busy === editing.id}
      />

      <Dialog open={upgradeOpen} onOpenChange={setUpgradeOpen}>
        <DialogContent data-space={space} className="overflow-hidden sm:max-w-md">
          <div className="-mx-6 -mt-6 mb-2 bg-[var(--space)] px-6 pb-6 pt-8 text-white">
            <div className="grid size-12 place-items-center rounded-2xl bg-white/15 animate-in zoom-in-50 spin-in-12 duration-500">
              <Sparkles className="size-6" />
            </div>
            <div className="mt-5 flex gap-1.5" aria-hidden>
              {Array.from({ length: TASK_LIMIT }, (_, i) => (
                <div
                  key={i}
                  className="h-1.5 flex-1 rounded-full bg-white animate-in fade-in zoom-in-50 fill-mode-both duration-300"
                  style={{ animationDelay: `${150 + i * 70}ms` }}
                />
              ))}
            </div>
          </div>
          <DialogHeader>
            <DialogTitle className="font-display text-2xl">Upgrade to add more tasks</DialogTitle>
            <DialogDescription>
              The free plan holds {TASK_LIMIT} tasks per space, and this one is full. Upgrade
              for unlimited tasks, or finish and delete one to make room.
            </DialogDescription>
          </DialogHeader>
          <ul className="space-y-2 text-sm">
            {["Unlimited tasks in every space", "Unlimited team members", "Priority support"].map((f) => (
              <li key={f} className="flex items-center gap-2">
                <span className="grid size-5 place-items-center rounded-full bg-[var(--space)]/10 text-[var(--space)]">
                  <Check className="size-3" />
                </span>
                {f}
              </li>
            ))}
          </ul>
          <DialogFooter className="mt-2">
            <Button variant="outline" onClick={() => setUpgradeOpen(false)}>
              Not now
            </Button>
            <Button
              className={spaceBtn}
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

function Segmented({
  label,
  value,
  onChange,
  options,
  small,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  options: { id: string; label: string; icon: typeof User }[];
  small?: boolean;
}) {
  const index = options.findIndex((o) => o.id === value);
  return (
    <div role="group" aria-label={label} className="flex items-center gap-2">
      {small && <span className="hidden text-sm text-slate-500 sm:inline">{label}</span>}
      <div className="relative grid flex-1 rounded-full border border-[var(--line)] bg-white p-1 shadow-sm sm:flex-none"
        style={{ gridTemplateColumns: `repeat(${options.length}, minmax(0, 1fr))` }}>
        {/* Sliding indicator */}
        <span
          aria-hidden
          className="absolute inset-y-1 left-1 rounded-full bg-[var(--space)] shadow-md shadow-[var(--space)]/25 transition-[transform,background-color] duration-300 ease-[cubic-bezier(0.3,1.3,0.5,1)]"
          style={{
            width: `calc((100% - 0.5rem) / ${options.length})`,
            transform: `translateX(${index * 100}%)`,
          }}
        />
        {options.map(({ id, label: l, icon: Icon }) => (
          <button
            key={id}
            aria-pressed={value === id}
            onClick={() => onChange(id)}
            className={`relative z-10 flex items-center justify-center gap-1.5 rounded-full font-medium transition-colors duration-300 ${
              small ? "px-3 py-1.5 text-xs sm:text-sm" : "px-5 py-2 text-sm"
            } ${value === id ? "text-white" : "text-slate-600 hover:text-[var(--ink)]"} ${focusRing}`}
          >
            <Icon className="size-4" />
            {l}
          </button>
        ))}
      </div>
    </div>
  );
}

function TaskRow({
  task,
  index,
  perms,
  busy,
  leaving,
  onToggle,
  onStatus,
  onEdit,
  onDelete,
}: {
  task: Task;
  index: number;
  perms: ReturnType<typeof can>;
  busy: boolean;
  leaving: boolean;
  onToggle: () => void;
  onStatus: (s: Status) => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const done = task.status === "done";
  const overdue = !done && task.dueDate < today();
  return (
    // Grid rows 1fr -> 0fr collapses the row smoothly on delete
    <li
      className={`grid transition-[grid-template-rows,opacity,transform] duration-300 ease-in ${
        leaving ? "grid-rows-[0fr] translate-x-6 opacity-0" : "grid-rows-[1fr]"
      }`}
    >
      <div className="min-h-0">
        <div
          className={`group relative flex flex-wrap items-center gap-3 overflow-hidden rounded-2xl border border-[var(--line)] bg-white p-3 pl-4 shadow-sm transition-all duration-200 animate-in fade-in slide-in-from-bottom-2 fill-mode-both hover:shadow-md sm:flex-nowrap ${
            busy ? "opacity-60" : ""
          }`}
          style={{ animationDelay: `${index * 60}ms` }}
        >
          <span aria-hidden className={`absolute inset-y-0 left-0 w-1 transition-colors duration-300 ${statusDot[task.status]}`} />

          <button
            role="checkbox"
            aria-checked={done}
            aria-label={done ? `Reopen ${task.title}` : `Complete ${task.title}`}
            disabled={!perms.edit || busy}
            onClick={onToggle}
            className={`grid size-6 shrink-0 place-items-center rounded-full border-2 transition-all duration-300 enabled:hover:scale-110 disabled:cursor-not-allowed ${
              done ? "border-[var(--space)] bg-[var(--space)] text-white" : "border-slate-300 bg-white enabled:hover:border-[var(--space)]"
            } ${focusRing}`}
          >
            {busy ? (
              <Loader2 className="size-3.5 animate-spin text-slate-400" />
            ) : (
              done && <Check key="c" className="size-3.5 animate-pop" strokeWidth={3} />
            )}
          </button>

          <div className="min-w-0 flex-1">
            {/* Strike line grows across the title when done */}
            <p className="truncate font-medium">
              <span
                className={`bg-[linear-gradient(currentColor,currentColor)] bg-[position:0_55%] bg-no-repeat transition-[background-size,color] duration-500 ${
                  done ? "bg-[length:100%_1.5px] text-slate-400" : "bg-[length:0%_1.5px]"
                }`}
              >
                {task.title}
              </span>
            </p>
            <p className={`mt-0.5 flex items-center gap-1 text-xs ${overdue ? "font-medium text-red-600" : "text-slate-500"}`}>
              <CalendarDays className="size-3.5" />
              {overdue && "Overdue, "}
              {new Date(task.dueDate + "T00:00").toLocaleDateString(undefined, {
                weekday: "short",
                month: "short",
                day: "numeric",
              })}
            </p>
          </div>

          <div className="flex w-full items-center gap-1 sm:w-auto">
            {perms.edit ? (
              <label className="relative flex-1 sm:flex-none">
                <span className="sr-only">Status</span>
                <span aria-hidden className={`pointer-events-none absolute left-2.5 top-1/2 size-2 -translate-y-1/2 rounded-full ${statusDot[task.status]}`} />
                <select
                  value={task.status}
                  disabled={busy}
                  onChange={(e) => onStatus(e.target.value as Status)}
                  className={`h-8 w-full cursor-pointer appearance-none rounded-full py-0 pl-6 pr-7 text-xs font-medium transition-colors disabled:opacity-60 ${statusPill[task.status]} ${focusRing}`}
                >
                  {STATUSES.map((s) => (
                    <option key={s} value={s}>{STATUS_LABEL[s]}</option>
                  ))}
                </select>
                <ChevronDown aria-hidden className="pointer-events-none absolute right-2 top-1/2 size-3.5 -translate-y-1/2 opacity-60" />
              </label>
            ) : (
              <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${statusPill[task.status]}`}>
                <span className={`size-2 rounded-full ${statusDot[task.status]}`} />
                {STATUS_LABEL[task.status]}
              </span>
            )}
            {perms.edit && (
              <Button variant="ghost" size="icon" aria-label={`Edit ${task.title}`} title="Edit" disabled={busy} onClick={onEdit} className="size-8 rounded-full text-slate-500 hover:text-[var(--ink)]">
                <Pencil className="size-4" />
              </Button>
            )}
            {perms.delete && (
              <Button variant="ghost" size="icon" aria-label={`Delete ${task.title}`} title="Delete" disabled={busy} onClick={onDelete} className="size-8 rounded-full text-slate-500 hover:bg-red-50 hover:text-red-600">
                <Trash2 className="size-4" />
              </Button>
            )}
          </div>
        </div>
      </div>
    </li>
  );
}

function EditDialog({
  space,
  task,
  onClose,
  onSave,
  saving,
}: {
  space: Space;
  task: Task | null;
  onClose: () => void;
  onSave: (patch: TaskInput) => void;
  saving: boolean;
}) {
  return (
    <Dialog open={!!task} onOpenChange={(o) => !o && onClose()}>
      <DialogContent data-space={space} className="sm:max-w-md">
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
            <label className="block space-y-1.5 text-sm font-medium">
              <span>Title</span>
              <Input name="title" defaultValue={task.title} required maxLength={120} className="h-10" />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block space-y-1.5 text-sm font-medium">
                <span>Due date</span>
                <Input name="dueDate" type="date" defaultValue={task.dueDate} required className="h-10" />
              </label>
              <label className="block space-y-1.5 text-sm font-medium">
                <span>Status</span>
                <select
                  name="status"
                  defaultValue={task.status}
                  className={`h-10 w-full rounded-md border border-input bg-white px-2 text-sm ${focusRing}`}
                >
                  {STATUSES.map((s) => (
                    <option key={s} value={s}>{STATUS_LABEL[s]}</option>
                  ))}
                </select>
              </label>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
              <Button type="submit" disabled={saving} className={`gap-1.5 ${spaceBtn}`}>
                {saving && <Loader2 className="size-4 animate-spin" />}
                {saving ? "Saving" : "Save changes"}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
