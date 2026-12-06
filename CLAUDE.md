# Team Planner

A small task planner with two isolated spaces (Personal, Team). Next.js (App Router) + React + TypeScript + Tailwind + shadcn/ui.

## Requirements (source of truth)

1. **Spaces**: Personal and Team, with a switch. Tasks never mix between them.
2. **Tasks**: add, edit, complete, delete. Each task has `title`, `dueDate`, `status` (`todo` | `doing` | `done`).
3. **Roles (Team only)**: Owner = everything. Member = everything except delete. Guest = view only. A role selector exists so each role can be tested. Personal space always acts as Owner.
4. **Limit**: max 5 tasks per space. Trying to add a 6th shows an Upgrade message.
5. **Fake API**: every call waits 1s and fails 20% of the time. UI shows loading, an error with a Retry button, and an empty state.
6. **Persistence**: tasks survive a page refresh (localStorage).
7. **Design**: own design, works on desktop and mobile.

## Commands

```bash
npm run dev      # http://localhost:3000
npm run build
npm run lint
npm test         # node self-check for the fake API rules
```

## Architecture

```
src/
  app/                 layout (fonts), page (renders <Planner/>), globals.css (theme tokens)
  components/ui/       shadcn components (generated, don't hand-edit unless needed)
  components/planner/  app UI (planner, task list, task form, upgrade dialog, states)
  lib/types.ts         Task, Space, Role, Status
  lib/api.ts           fake API: 1s delay, 20% failure, localStorage persistence, 5-task limit
  lib/permissions.ts   role -> allowed actions
  hooks/use-tasks.ts   per-space load/mutate state (loading | error | ready)
```

- **Isolation**: storage is keyed per space (`team-planner:tasks:<space>`). The API takes `space` on every call; there is no shared list.
- **Limit is enforced in the API** (throws `LimitError`), and the UI checks it first so it can show the Upgrade dialog without a network round trip.
- **Permissions are enforced in the UI** (actions are hidden or disabled per role). This is a demo, so there is no server auth.
- **Mutation failures** show a toast with a Retry action. **Load failures** show an inline error with a Retry button.

## Design tokens

- Space accent recolors the page: Personal = moss `#2F6B4F`, Team = plum `#5B3A8C` (set via `data-space` on the root and the `--accent-space` CSS var).
- Ink `#1A2033`, paper `#F5F6FA`, line `#DDE1EA`, Doing = amber `#B7791F`.
- Fonts: Bricolage Grotesque (headings), Figtree (body). Sentence case and no all-caps labels.
- Single left-aligned column, max-w ~720px. Must work at 375px wide.

## Conventions

- One git commit per feature. Plain messages, no AI/Claude attribution lines.
- Prefer existing shadcn components over custom widgets.
- Keep it small: no state library and no backend.

@AGENTS.md
