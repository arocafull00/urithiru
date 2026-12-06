"use client";
import useSWR, { type SWRConfiguration } from "swr";
import { useDashboard } from "@/stores/dashboard";

export function useCachedSWR<T>(
  url: string | null,
  userId: string,
  options?: SWRConfiguration<T>,
) {
  const key = url ? `${userId}:${url}` : "";
  const snapshot = useDashboard((state) =>
    key ? (state.cache[key] as T | undefined) : undefined,
  );
  return useSWR<T>(url ? [url, userId] : null, {
    dedupingInterval: 300000,
    ...options,
    fallbackData: snapshot,
    onSuccess: (result, swrKey, config) => {
      useDashboard.getState().rememberCache(key, result);
      options?.onSuccess?.(result, swrKey, config);
    },
  });
}
