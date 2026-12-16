"use client"

import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { unwrapBilling } from "@/features/billing/lib/billing-error"
import type {
  BillingSettings,
  Rates,
  CreateInvoiceValues,
  CreateTimeValues,
  DraftInput,
  InvoiceQuery,
  PaymentInput,
  Terms,
  TimeQuery,
  UpdateTimeValues,
} from "@/features/billing/types/billing"
import { casesKey } from "@/features/cases/lib/query-key"
import { clientsKey } from "@/features/clients/hooks/use-clients"
import { documentsKey } from "@/features/documents/hooks/use-documents"
import { api } from "@/lib/api"

const billing = api.api.billing
const billingKey = ["billing"]
// Colleagues record times and payments at any time.
const fresh = { staleTime: 0 } as const

export const useBillingSettings = () =>
  useQuery({
    queryKey: [...billingKey, "settings"],
    queryFn: () => unwrapBilling(billing.settings.get()),
    ...fresh,
  })

export const useTerms = (caseId: string) =>
  useQuery({
    queryKey: [...billingKey, "terms", caseId],
    queryFn: () => unwrapBilling(billing.terms({ caseId }).get()),
    ...fresh,
  })

export const useOrganizationRates = () =>
  useQuery({
    queryKey: [...billingKey, "rates"],
    queryFn: () => unwrapBilling(billing.rates.get()),
    ...fresh,
  })

export const useClientRates = (clientId: string) =>
  useQuery({
    queryKey: [...billingKey, "rates", clientId],
    queryFn: () => unwrapBilling(billing.clients({ clientId }).rates.get()),
    ...fresh,
  })

export const useTimes = (query: TimeQuery) =>
  useQuery({
    queryKey: [...billingKey, "times", query],
    queryFn: () => unwrapBilling(billing.times.get({ query })),
    placeholderData: keepPreviousData,
    ...fresh,
  })

/** The user's own timers, with the moment they were read: their time goes on from there. */
export const useTimers = (enabled = true) =>
  useQuery({
    queryKey: [...billingKey, "timers"],
    queryFn: async () => ({
      timers: await unwrapBilling(billing.timers.get()),
      readAt: Date.now(),
    }),
    enabled,
    // Another tab may have started or stopped one.
    refetchOnWindowFocus: true,
    ...fresh,
  })

export const useInvoices = (query: InvoiceQuery) =>
  useQuery({
    queryKey: [...billingKey, "invoices", query],
    queryFn: () => unwrapBilling(billing.invoices.get({ query })),
    placeholderData: keepPreviousData,
    ...fresh,
  })

export const useInvoice = (id: string) =>
  useQuery({
    queryKey: [...billingKey, "invoice", id],
    queryFn: () => unwrapBilling(billing.invoices({ id }).get()),
    ...fresh,
  })

function useBillingMutation<T, R>(mutationFn: (values: T) => Promise<R>) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn,
    onSettled: () =>
      Promise.all(
        // Cases and clients show it in their logs; invoices are saved as documents.
        [billingKey, casesKey, clientsKey, documentsKey].map((queryKey) =>
          queryClient.invalidateQueries({ queryKey })
        )
      ),
  })
}

export const useSaveSettings = () =>
  useBillingMutation((values: BillingSettings) => unwrapBilling(billing.settings.put(values)))

export const useSaveTerms = (caseId: string) =>
  useBillingMutation((values: { terms: Terms; applyRate: boolean }) =>
    unwrapBilling(billing.terms({ caseId }).put(values))
  )

export const useSaveClientRates = (clientId: string) =>
  useBillingMutation((values: { rates: Rates; applyRate: boolean }) =>
    unwrapBilling(billing.clients({ clientId }).rates.put(values))
  )

/** Recorded times keep their rate, so `applyRate` has no effect here. */
export const useSaveOrganizationRates = () =>
  useBillingMutation(({ rates }: { rates: Rates; applyRate: boolean }) =>
    unwrapBilling(billing.rates.put(rates))
  )

export const useCreateAgreement = (caseId: string) =>
  useBillingMutation(() => unwrapBilling(billing.terms({ caseId }).agreement.post()))

export const useCreateTime = () =>
  useBillingMutation((values: CreateTimeValues) => unwrapBilling(billing.times.post(values)))

export const useUpdateTime = (id: string) =>
  useBillingMutation((values: UpdateTimeValues) => unwrapBilling(billing.times({ id }).patch(values)))

export const useDeleteTime = (id: string) =>
  useBillingMutation(() => unwrapBilling(billing.times({ id }).delete()))

export const useChangeTimer = (caseId: string) =>
  useBillingMutation((action: "start" | "pause" | "discard") => {
    const timer = billing.timers({ caseId })
    return unwrapBilling(action === "discard" ? timer.delete() : timer[action].post())
  })

export const useCreateInvoice = () =>
  useBillingMutation((values: CreateInvoiceValues) => unwrapBilling(billing.invoices.post(values)))

export const useSaveDraft = (id: string) =>
  useBillingMutation((values: DraftInput) =>
    unwrapBilling(billing.invoices({ id }).put(values))
  )

/** Saves the draft first, so that what is on screen is what gets issued. */
export const useIssueInvoice = (id: string) =>
  useBillingMutation(async ({ draft, expectedDue }: { draft: DraftInput; expectedDue: number }) => {
    await unwrapBilling(billing.invoices({ id }).put(draft))
    return unwrapBilling(billing.invoices({ id }).issue.post({ expectedDue }))
  })

export const useDiscardDraft = (id: string) =>
  useBillingMutation(() => unwrapBilling(billing.invoices({ id }).delete()))

export const useCancelInvoice = (id: string) =>
  useBillingMutation((reason: string) =>
    unwrapBilling(billing.invoices({ id }).cancel.post({ reason }))
  )

export const useAddPayment = (id: string) =>
  useBillingMutation((values: PaymentInput) =>
    unwrapBilling(billing.invoices({ id }).payments.post(values))
  )

export const useReversePayment = (id: string) =>
  useBillingMutation((paymentId: string) =>
    unwrapBilling(billing.invoices({ id }).payments({ paymentId }).reverse.post())
  )
