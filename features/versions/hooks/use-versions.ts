"use client"

import { useInfiniteQuery } from "@tanstack/react-query"
import { getVersionErrorMessage } from "@/features/versions/lib/version-error"
import { versionsKey } from "@/features/versions/lib/query-key"
import type { VersionQuery } from "@/features/versions/types/version"
import { api } from "@/lib/api"

export const useVersions = (query: Omit<VersionQuery, "before">) =>
  useInfiniteQuery({
    queryKey: [...versionsKey, query],
    queryFn: async ({ pageParam }) => {
      const { data, error } = await api.api.versions.get({
        query: { ...query, before: pageParam },
      })
      if (error) throw new Error(getVersionErrorMessage(error.value))
      return data
    },
    initialPageParam: undefined as number | undefined,
    getNextPageParam: ({ versions, hasMore }) => (hasMore ? versions.at(-1)?.id : undefined),
    // Colleagues change things at any time.
    staleTime: 0,
  })
