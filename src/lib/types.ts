export type Space = "personal" | "team";
export type Role = "owner" | "member" | "guest";
export type Status = "todo" | "doing" | "done";

export interface Task {
  id: string;
  title: string;
  dueDate: string; // yyyy-mm-dd, as given by <input type="date">
  status: Status;
  createdAt: number;
}

export type TaskInput = Pick<Task, "title" | "dueDate" | "status">;

export const TASK_LIMIT = 5;

export const STATUS_LABEL: Record<Status, string> = {
  todo: "To do",
  doing: "Doing",
  done: "Done",
};
