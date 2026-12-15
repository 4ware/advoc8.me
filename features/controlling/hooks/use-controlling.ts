"use client"

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { unwrapControlling } from "@/features/controlling/lib/controlling-error"
import type { CapacityInput, Range } from "@/features/controlling/types/controlling"
import { api } from "@/lib/api"
import { downloadFile } from "@/lib/download-file"

const controlling = api.api.controlling
const controllingKey = ["controlling"]
// Times, invoices and payments change all the time.
const options = { staleTime: 0, placeholderData: keepPreviousData } as const

export const useRevenue = (range: Range) =>
  useQuery({
    queryKey: [...controllingKey, "revenue", range],
    queryFn: () => unwrapControlling(controlling.revenue.get({ query: range })),
    ...options,
  })

export const useUtilization = (range: Range) =>
  useQuery({
    queryKey: [...controllingKey, "utilization", range],
    queryFn: () => unwrapControlling(controlling.utilization.get({ query: range })),
    ...options,
  })

export const useReceivables = () =>
  useQuery({
    queryKey: [...controllingKey, "receivables"],
    queryFn: () => unwrapControlling(controlling.receivables.get()),
    ...options,
  })

export const useCaseFigures = (range: Range) =>
  useQuery({
    queryKey: [...controllingKey, "cases", range],
    queryFn: () => unwrapControlling(controlling.cases.get({ query: range })),
    ...options,
  })

export const useStatistics = (range: Range) =>
  useQuery({
    queryKey: [...controllingKey, "statistics", range],
    queryFn: () => unwrapControlling(controlling.statistics.get({ query: range })),
    ...options,
  })

export function useSaveCapacity(userId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: CapacityInput) =>
      unwrapControlling(controlling.capacity({ userId }).put(input)),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: controllingKey }),
  })
}

export const useDownloadReport = (range: Range) =>
  useMutation({
    mutationFn: async () =>
      downloadFile(
        `Controlling ${range.from} bis ${range.to}.pdf`,
        await unwrapControlling(controlling.report.get({ query: range })),
        "application/pdf"
      ),
  })
