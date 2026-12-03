"use client";

import { ApiError, isProblemDetails, type components } from "@deutschai/api-client";
import { useMutation, useQuery, useQueryClient, type QueryKey } from "@tanstack/react-query";

import { readPublicEnv } from "./env";
import { createSupabaseBrowserClient } from "./supabase/client";

export type Schemas = components["schemas"];
export type Me = Schemas["MeOut"];
export type Course = Schemas["CourseOut"];
export type Chapter = Schemas["ModuleOut"];
export type Lesson = Schemas["LessonOut"];
export type Block = Schemas["LessonContentOut"];
export type Exercise = Schemas["ExerciseOut"];
export type Question = Schemas["QuestionOut"];
export type GrammarTopic = Schemas["GrammarTopicOut"];
export type Word = Schemas["VocabularyOut"];

/** The admin content collections, as in /v1/admin/content/{type}. */
export type ContentType =
  | "courses"
  | "modules"
  | "lessons"
  | "lesson-contents"
  | "grammar-topics"
  | "vocabulary"
  | "exercises"
  | "questions";

export const PUBLISHABLE: ContentType[] = [
  "courses",
  "modules",
  "lessons",
  "grammar-topics",
  "vocabulary",
  "exercises",
];

export interface Page<T> {
  items: T[];
  next_cursor: string | null;
}

/** Calls the API with the signed-in staff member's token; throws ApiError on failure. */
export async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const supabase = createSupabaseBrowserClient();
  const token = (await supabase?.auth.getSession())?.data.session?.access_token;
  let response: Response;
  try {
    response = await fetch(`${readPublicEnv().apiUrl.replace(/\/+$/, "")}${path}`, {
      method,
      headers: {
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ApiError({
      type: "about:blank",
      title: "Can't reach the DeutschAI API. Check your connection and try again.",
      status: 0,
      code: "network_error",
      correlation_id: null,
    });
  }
  if (response.status === 204) return undefined as T;
  const data: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    if (isProblemDetails(data)) throw new ApiError(data);
    throw new ApiError({
      type: "about:blank",
      title: "Something went wrong. Try again.",
      status: response.status,
      code: "http_error",
      correlation_id: response.headers.get("x-request-id"),
    });
  }
  return data as T;
}

const base = (type: ContentType) => `/v1/admin/content/${type}`;

function query(params: Record<string, string | number | boolean | undefined | null>) {
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") search.set(key, String(value));
  }
  const text = search.toString();
  return text ? `?${text}` : "";
}

export function useMe() {
  return useQuery({
    queryKey: ["me"],
    queryFn: () => request<Me>("GET", "/v1/me"),
    staleTime: 60_000,
  });
}

export interface ListParams {
  parent_id?: string;
  status?: string;
  awaiting_review?: boolean;
  q?: string;
  limit?: number;
}

export function useList<T>(type: ContentType, params: ListParams = {}, enabled = true) {
  return useQuery({
    queryKey: [type, "list", params],
    queryFn: () => request<Page<T>>("GET", `${base(type)}${query({ limit: 100, ...params })}`),
    enabled,
  });
}

export function useItem<T>(type: ContentType, id: string | undefined) {
  return useQuery({
    queryKey: [type, "item", id],
    queryFn: () => request<T>("GET", `${base(type)}/${id}`),
    enabled: Boolean(id),
  });
}

/** Create, update, delete and lifecycle actions; each refreshes every cached content list. */
export function useContentMutation<TBody, TResult>(
  method: "POST" | "PATCH" | "DELETE",
  pathFor: (body: TBody) => string,
  invalidate: QueryKey[] = [],
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: TBody) =>
      request<TResult>(method, pathFor(body), method === "DELETE" ? undefined : body),
    onSuccess: () => {
      void queryClient.invalidateQueries();
      for (const key of invalidate) void queryClient.invalidateQueries({ queryKey: key });
    },
  });
}

export const paths = {
  list: base,
  item: (type: ContentType, id: string) => `${base(type)}/${id}`,
  action: (type: ContentType, id: string, action: "submit" | "publish" | "archive") =>
    `${base(type)}/${id}/${action}`,
};

export function useCreate<TBody, TResult = unknown>(type: ContentType) {
  return useContentMutation<TBody, TResult>("POST", () => base(type));
}

export function useUpdate<TBody, TResult = unknown>(type: ContentType, id: string) {
  return useContentMutation<TBody, TResult>("PATCH", () => `${base(type)}/${id}`);
}

export function useRemove(type: ContentType) {
  return useContentMutation<string, void>("DELETE", (id) => `${base(type)}/${id}`);
}

export type LifecycleAction = "submit" | "publish" | "archive";

/** Submit for review (editors), publish with a review note (reviewers), archive (reviewers). */
export function useLifecycle(type: ContentType, id: string) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ action, note }: { action: LifecycleAction; note?: string }) =>
      request<unknown>(
        "POST",
        paths.action(type, id, action),
        action === "publish" ? { note: note?.trim() || null } : undefined,
      ),
    onSuccess: () => void queryClient.invalidateQueries(),
  });
}

export const can = (me: Me | undefined, permission: string) =>
  Boolean(me?.permissions.includes(permission as never));
