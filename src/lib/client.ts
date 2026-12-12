import useSWR, { type SWRConfiguration } from "swr";

export class ApiClientError extends Error {
  status: number;
  code: string;
  details?: unknown;

  constructor(
    message: string,
    status: number,
    code = "REQUEST_FAILED",
    details?: unknown,
  ) {
    super(message);
    this.name = "ApiClientError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

type ApiEnvelope<T> = { data: T };
type ApiErrorEnvelope = {
  error?: { message?: string; code?: string; details?: unknown };
};

export async function apiFetch<T>(
  url: string,
  init?: RequestInit,
): Promise<T> {
  const response = await fetch(url, {
    ...init,
    headers: {
      ...(init?.body ? { "Content-Type": "application/json" } : {}),
      ...(init?.headers ?? {}),
    },
    credentials: "same-origin",
    cache: "no-store",
  });

  let payload: ApiEnvelope<T> | ApiErrorEnvelope | null = null;
  try {
    payload = (await response.json()) as ApiEnvelope<T> | ApiErrorEnvelope;
  } catch {
    payload = null;
  }

  if (!response.ok) {
    const error = (payload as ApiErrorEnvelope | null)?.error;
    throw new ApiClientError(
      error?.message ?? `Request failed with status ${response.status}`,
      response.status,
      error?.code ?? "REQUEST_FAILED",
      error?.details,
    );
  }

  return (payload as ApiEnvelope<T>).data;
}

export function useApi<T>(
  key: string | null,
  options?: SWRConfiguration<T, ApiClientError> & { fallbackData?: T },
) {
  return useSWR<T, ApiClientError>(key, (url: string) => apiFetch<T>(url), {
    revalidateOnFocus: false,
    shouldRetryOnError: false,
    ...options,
  });
}

export function postJson<T>(url: string, body?: unknown): Promise<T> {
  return apiFetch<T>(url, {
    method: "POST",
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

export function patchJson<T>(url: string, body: unknown): Promise<T> {
  return apiFetch<T>(url, {
    method: "PATCH",
    body: JSON.stringify(body),
  });
}

export function putJson<T>(url: string, body?: unknown): Promise<T> {
  return apiFetch<T>(url, {
    method: "PUT",
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

export function deleteJson<T>(url: string): Promise<T> {
  return apiFetch<T>(url, { method: "DELETE" });
}
