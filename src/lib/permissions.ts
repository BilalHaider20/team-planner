import type { Role } from "./types.ts";

export function can(role: Role) {
  return {
    create: role !== "guest",
    edit: role !== "guest",
    delete: role === "owner",
  };
}
