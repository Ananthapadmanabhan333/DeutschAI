"use client";

import { useQueries } from "@tanstack/react-query";

import { browserApi, unwrap } from "./client";
import { keys } from "./queries";

/**
 * Several courses with their lessons, sharing `useCourse`'s cache (the learning map). Kept
 * out of queries.ts so `useQueries` only loads on the page that needs it.
 */
export function useCourseDetails(ids: string[]) {
  return useQueries({
    queries: ids.map((id) => ({
      queryKey: keys.course(id),
      queryFn: () =>
        unwrap(
          browserApi().GET("/v1/courses/{course_id}", { params: { path: { course_id: id } } }),
        ),
    })),
  });
}
