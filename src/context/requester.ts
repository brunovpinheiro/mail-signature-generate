import { createContext, useContext } from 'react'
import type { CompanyConfig } from '@/lib/company-domains'

export interface RequesterInfo {
  name: string
  email: string
  company: CompanyConfig
}

interface RequesterContextValue {
  requester: RequesterInfo | null
  setRequester: (info: RequesterInfo) => void
  clearRequester: () => void
}

export const RequesterContext = createContext<RequesterContextValue | null>(null)

export function useRequester(): RequesterContextValue {
  const ctx = useContext(RequesterContext)
  if (!ctx) throw new Error('useRequester must be used inside RequesterProvider')
  return ctx
}
