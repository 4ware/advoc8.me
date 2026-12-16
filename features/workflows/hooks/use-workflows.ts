"use client"

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { unwrapWorkflow } from "@/features/workflows/lib/workflow-error"
import type { WorkflowInput } from "@/features/workflows/types/workflow"
import { api } from "@/lib/api"

const workflows = api.api.workflows
const workflowsKey = ["workflows"]

export const useWorkflows = () =>
  useQuery({
    queryKey: workflowsKey,
    queryFn: () => unwrapWorkflow(workflows.get()),
    staleTime: 0,
  })

function useWorkflowMutation<T, R>(mutationFn: (values: T) => Promise<R>) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn,
    onSettled: () => queryClient.invalidateQueries({ queryKey: workflowsKey }),
  })
}

/** Adds a workflow, or changes the one with this id. */
export const useSaveWorkflow = (id: string | null) =>
  useWorkflowMutation(async (values: WorkflowInput) => {
    if (id) await unwrapWorkflow(workflows({ id }).put(values))
    else await unwrapWorkflow(workflows.post(values))
  })

export const useDeleteWorkflow = () =>
  useWorkflowMutation((id: string) => unwrapWorkflow(workflows({ id }).delete()))
