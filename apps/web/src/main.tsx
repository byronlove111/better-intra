import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import { BrowserRouter } from "react-router-dom"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"

import App from "./App"
import { ApiError } from "@/lib/api"
import "./index.css"

function shouldRetryQuery(failureCount: number, error: Error) {
  if (failureCount >= 2) {
    return false
  }
  if (!(error instanceof ApiError)) {
    return false
  }
  // 429 = quota 42, 502 = Intra down/timeout. Wait, then retry once or twice.
  return error.status === 429 || error.status === 502
}

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: shouldRetryQuery,
      retryDelay: (attempt) => 1000 * 2 ** attempt,
      refetchOnWindowFocus: false,
      refetchOnReconnect: false,
      staleTime: 5 * 60 * 1000,
    },
  },
})

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </QueryClientProvider>
  </StrictMode>,
)
