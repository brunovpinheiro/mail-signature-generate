import { useState } from 'react'
import { RequesterContext, type RequesterInfo } from './requester'

export function RequesterProvider({ children }: { children: React.ReactNode }) {
  const [requester, setRequesterState] = useState<RequesterInfo | null>(null)

  return (
    <RequesterContext.Provider
      value={{
        requester,
        setRequester: setRequesterState,
        clearRequester: () => setRequesterState(null),
      }}
    >
      {children}
    </RequesterContext.Provider>
  )
}
