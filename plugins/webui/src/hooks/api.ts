import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useToast } from "@astryxdesign/core/Toast";
import type { ApiEnvelope } from "@/api/types";
import { AppError, extractApiError } from "@/api/errors";
import { getStatus } from "@/api/system";
import { listProfiles } from "@/api/profiles";
import { listProxies } from "@/api/proxies";
import { listVisitors } from "@/api/visitors";
import { listBindings } from "@/api/bindings";
export async function data<T>(request: Promise<ApiEnvelope<T>>): Promise<T> {
  const response = await request;
  if (!response.success || response.data === undefined)
    throw new AppError(
      response.error?.message || "Empty API response",
      response.error?.code,
    );
  return response.data;
}
// Commands such as DELETE may succeed without a response payload.
export async function command(request: Promise<ApiEnvelope<unknown>>): Promise<void> {
  const response = await request;
  if (!response.success)
    throw new AppError(
      response.error?.message || "API request failed",
      response.error?.code,
    );
}
export function useStatus() {
  return useQuery({
    queryKey: ["status"],
    queryFn: () => data(getStatus()),
    refetchInterval: (q) =>
      q.state.fetchFailureCount
        ? Math.min(60000, 3000 * 2 ** q.state.fetchFailureCount)
        : 3000,
  });
}
export function useProfiles() {
  return useQuery({
    queryKey: ["profiles"],
    queryFn: () => data(listProfiles()),
  });
}
export function useProxies() {
  return useQuery({
    queryKey: ["proxies"],
    queryFn: () => data(listProxies()),
  });
}
export function useVisitors() {
  return useQuery({
    queryKey: ["visitors"],
    queryFn: () => data(listVisitors()),
  });
}
export function useBindings() {
  return useQuery({
    queryKey: ["bindings"],
    queryFn: () => data(listBindings()),
  });
}
export function useAction<T>(
  fn: (value: T) => Promise<unknown>,
  success?: string,
  onSuccess?: (value: T) => void,
) {
  const client = useQueryClient();
  const showToast = useToast();
  return useMutation({
    mutationFn: fn,
    onSuccess: async (value) => {
      onSuccess?.(value as T);
      if (success) showToast({ body: success });
      await client.invalidateQueries();
    },
    onError: async (error) => {
      showToast({ body: extractApiError(error).message, type: "error" });
      // A batch may have committed some records before a later request failed.
      await client.invalidateQueries();
    },
  });
}
