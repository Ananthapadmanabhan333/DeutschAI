"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { browserApi, unwrap } from "./client";
import type { Schemas } from "./queries";

/**
 * XP, levels, quests and the opt-in leaderboard (animation stage 6, on stage 10's API). Every
 * figure comes from the server; nothing here sends an XP amount. Kept out of queries.ts so
 * only the pages that show them load these hooks.
 */
export type XpSummary = Schemas["XpOut"];
export type Quests = Schemas["QuestsOut"];
export type Quest = Schemas["QuestOut"];
export type Leaderboard = Schemas["LeaderboardOut"];
export type LevelInfo = Schemas["LevelOut"];

export const gamificationKeys = {
  xp: ["gamification", "xp"] as const,
  quests: ["gamification", "quests"] as const,
  leaderboard: ["gamification", "leaderboard"] as const,
};

export function useXp() {
  return useQuery({
    queryKey: gamificationKeys.xp,
    queryFn: () => unwrap(browserApi().GET("/v1/me/xp")),
    refetchOnWindowFocus: true,
  });
}

export function useQuests() {
  return useQuery({
    queryKey: gamificationKeys.quests,
    queryFn: () => unwrap(browserApi().GET("/v1/me/quests")),
    refetchOnWindowFocus: true,
  });
}

export function useLeaderboard() {
  return useQuery({
    queryKey: gamificationKeys.leaderboard,
    queryFn: () => unwrap(browserApi().GET("/v1/me/leaderboard")),
  });
}

function useBoardMutation(run: () => Promise<Leaderboard | undefined>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: run,
    onSuccess: (board) => {
      if (board) queryClient.setQueryData(gamificationKeys.leaderboard, board);
      else void queryClient.invalidateQueries({ queryKey: gamificationKeys.leaderboard });
    },
  });
}

export function useJoinLeaderboard() {
  return useBoardMutation(() => unwrap(browserApi().PUT("/v1/me/leaderboard")));
}

export function useRenameOnLeaderboard() {
  return useBoardMutation(() => unwrap(browserApi().POST("/v1/me/leaderboard/name")));
}

export function useLeaveLeaderboard() {
  return useBoardMutation(async () => {
    await unwrap(browserApi().DELETE("/v1/me/leaderboard"));
    return undefined;
  });
}
