"use client"

import { useMutation } from "@tanstack/react-query"
import { OrganizationRequestError } from "@/features/organization/lib/organization-error"
import type { OrganizationInput } from "@/features/organization/types/organization"
import { api } from "@/lib/api"

export const useUpdateOrganization = () =>
  useMutation({
    mutationFn: async (values: OrganizationInput) => {
      const { error } = await api.api.organization.patch(values)
      if (error) throw new OrganizationRequestError(error.value)
    },
  })
