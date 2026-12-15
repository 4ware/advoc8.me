export const taskViews = [
  { id: "list", label: "Liste" },
  { id: "team", label: "Teamübersicht" },
  { id: "control", label: "Fristenkontrolle" },
] as const
export type TaskView = (typeof taskViews)[number]["id"]

/** The view from the address; the list for anything unknown. */
export const getTaskView = (value: unknown): TaskView =>
  taskViews.find(({ id }) => id === value)?.id ?? "list"
