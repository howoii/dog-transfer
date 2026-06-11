import { MutationCache, QueryClient } from "@tanstack/react-query";
import { pushToast } from "../store/toastStore";
import { ApiError } from "./client";

function messageOf(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error) return error.message;
  return "操作失败";
}

export const queryClient = new QueryClient({
  // 写操作失败统一弹出提示，避免静默失败
  mutationCache: new MutationCache({
    onError: (error) => pushToast("error", messageOf(error)),
  }),
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
      staleTime: 5_000,
    },
  },
});
