"use client"

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { casesKey } from "@/features/cases/lib/query-key"
import { unwrapTask } from "@/features/tasks/lib/task-error"
import type {
  CloseTaskValues,
  TaskInput,
  TaskQuery,
  UpdateTaskValues,
} from "@/features/tasks/types/task"
import { versionsKey } from "@/features/versions/lib/query-key"
import { api } from "@/lib/api"

const tasksKey = ["tasks"]
const tasks = api.api.tasks
// Deadlines are too important for old data, and colleagues change them too.
const fresh = { staleTime: 0, refetchOnWindowFocus: true } as const

export function useTasks(query: TaskQuery) {
  return useQuery({
    queryKey: [...tasksKey, "list", query],
    queryFn: () => unwrapTask(tasks.get({ query })),
    placeholderData: keepPreviousData,
    ...fresh,
  })
}

export function useTask(id: string) {
  return useQuery({
    queryKey: [...tasksKey, "detail", id],
    queryFn: () => unwrapTask(tasks({ id }).get()),
    ...fresh,
  })
}

export function useTaskSummary() {
  return useQuery({
    queryKey: [...tasksKey, "summary"],
    queryFn: () => unwrapTask(tasks.summary.get()),
    ...fresh,
  })
}

export function useTeamLoad() {
  return useQuery({
    queryKey: [...tasksKey, "team"],
    queryFn: () => unwrapTask(tasks.team.get()),
    ...fresh,
  })
}

export function useDeadlineLog() {
  return useQuery({
    queryKey: [...tasksKey, "log"],
    queryFn: () => unwrapTask(tasks.log.get()),
    ...fresh,
  })
}

function useTaskMutation<T, R>(mutationFn: (values: T) => Promise<R>) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn,
    // Also after an error: it often means that someone else was faster.
    onSettled: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: tasksKey }),
        queryClient.invalidateQueries({ queryKey: casesKey }),
        queryClient.invalidateQueries({ queryKey: versionsKey }),
      ]),
  })
}

export const useCreateTask = () =>
  useTaskMutation((values: TaskInput) => unwrapTask(tasks.post(values)))

export const useUpdateTask = (id: string) =>
  useTaskMutation((values: UpdateTaskValues) => unwrapTask(tasks({ id }).patch(values)))

export const useVerifyTask = (id: string) =>
  useTaskMutation((dueOn: string) => unwrapTask(tasks({ id }).verify.post({ dueOn })))

export const useCloseTask = (id: string) =>
  useTaskMutation((values: CloseTaskValues) => unwrapTask(tasks({ id }).close.post(values)))

export const useReopenTask = (id: string) =>
  useTaskMutation(() => unwrapTask(tasks({ id }).reopen.post()))
