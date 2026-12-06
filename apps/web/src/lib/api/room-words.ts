"use client";

import { useQuery } from "@tanstack/react-query";

import { browserApi, unwrap } from "./client";
import type { Word } from "./queries";

/** Pages of 100 (the API's largest) read at most: 3,000 nouns, far beyond today's 186. */
const MAX_PAGES = 30;

export const nounsKey = ["vocabulary", "nouns", "all"] as const;

/**
 * Every published noun in the dictionary, read page by page from `/v1/vocabulary`, for the
 * vocabulary rooms to match their objects against. The API's search matches parts of words
 * and meanings, so asking for each lemma would still need exact matching here; reading the
 * nouns once is fewer requests. Kept out of queries.ts so it only loads on the rooms page.
 */
export function useNouns() {
  return useQuery({
    queryKey: nounsKey,
    queryFn: async () => {
      const words: Word[] = [];
      let cursor: string | undefined;
      for (let page = 0; page < MAX_PAGES; page++) {
        const result = await unwrap(
          browserApi().GET("/v1/vocabulary", {
            params: { query: { part_of_speech: "noun", limit: 100, cursor } },
          }),
        );
        words.push(...result.items);
        if (!result.next_cursor) break;
        cursor = result.next_cursor;
      }
      return words;
    },
    staleTime: 10 * 60_000,
  });
}
