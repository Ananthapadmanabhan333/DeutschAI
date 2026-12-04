import { unwrap, type components } from "@deutschai/api-client";
import { Directory, File, Paths } from "expo-file-system";

import { api } from "../api";
import { config } from "../config";
import { db } from "./db";

/**
 * Downloaded chapters (PRD PLT-FR-05, docs/OFFLINE.md): a chapter's lessons, exercises and
 * answer keys in the offline store, and its recordings as files on the device.
 */
export type ChapterPack = components["schemas"]["ChapterPack"];
export type OfflineLesson = ChapterPack["lessons"][number];

export interface DownloadedChapter {
  moduleId: string;
  title: string;
  courseTitle: string;
  level: string;
  version: string;
  sizeBytes: number;
  downloadedAt: string;
}

interface ChapterRow {
  module_id: string;
  title: string;
  course_title: string;
  cefr_level: string;
  version: string;
  pack: string;
  size_bytes: number;
  downloaded_at: string;
}

function audioDir(): Directory {
  const dir = new Directory(Paths.document, "audio");
  if (!dir.exists) dir.create({ intermediates: true });
  return dir;
}

function absolute(url: string): string {
  return url.startsWith("http") ? url : `${config.apiUrl ?? ""}${url}`;
}

export function downloadedChapters(userId: string): DownloadedChapter[] {
  return db()
    .getAllSync<ChapterRow>(
      "SELECT * FROM chapters WHERE user_id = ? ORDER BY downloaded_at DESC",
      userId,
    )
    .map((r) => ({
      moduleId: r.module_id,
      title: r.title,
      courseTitle: r.course_title,
      level: r.cefr_level,
      version: r.version,
      sizeBytes: r.size_bytes,
      downloadedAt: r.downloaded_at,
    }));
}

export function chapterPack(userId: string, moduleId: string): ChapterPack | null {
  const row = db().getFirstSync<ChapterRow>(
    "SELECT * FROM chapters WHERE user_id = ? AND module_id = ?",
    userId,
    moduleId,
  );
  return row ? (JSON.parse(row.pack) as ChapterPack) : null;
}

/** A downloaded lesson and its exercises, from whichever chapter holds it. */
export function offlineLesson(userId: string, lessonId: string): OfflineLesson | null {
  for (const row of db().getAllSync<ChapterRow>(
    "SELECT * FROM chapters WHERE user_id = ?",
    userId,
  )) {
    const pack = JSON.parse(row.pack) as ChapterPack;
    const lesson = pack.lessons.find((l) => l.lesson.id === lessonId);
    if (lesson) return lesson;
  }
  return null;
}

/** The local file for a downloaded recording, if there is one. */
export function localAudio(assetId: string): string | null {
  const row = db().getFirstSync<{ uri: string }>(
    "SELECT uri FROM audio_files WHERE asset_id = ?",
    assetId,
  );
  return row && new File(row.uri).exists ? row.uri : null;
}

export async function fetchPack(moduleId: string): Promise<ChapterPack> {
  if (!api) throw new Error("The app isn't connected to the DeutschAI API.");
  return unwrap(
    api.GET("/v1/offline/chapters/{module_id}", { params: { path: { module_id: moduleId } } }),
  );
}

/** Downloads (or updates) a chapter and its recordings. Recordings already on the device are
 * kept; ``onProgress`` reports files done out of files needed. */
export async function downloadChapter(
  userId: string,
  moduleId: string,
  onProgress?: (done: number, total: number) => void,
): Promise<DownloadedChapter> {
  const pack = await fetchPack(moduleId);
  const missing = pack.audio.filter((a) => !localAudio(a.id));
  let done = 0;
  onProgress?.(done, missing.length);
  for (const audio of missing) {
    const target = new File(audioDir(), `${audio.id}.audio`);
    if (target.exists) target.delete();
    const file = await File.downloadFileAsync(absolute(audio.url), target);
    db().runSync(
      "INSERT OR REPLACE INTO audio_files (asset_id, uri, size_bytes) VALUES (?, ?, ?)",
      audio.id,
      file.uri,
      file.size ?? audio.size_bytes ?? 0,
    );
    done += 1;
    onProgress?.(done, missing.length);
  }
  const now = new Date().toISOString();
  db().runSync(
    `INSERT OR REPLACE INTO chapters
       (module_id, user_id, title, course_title, cefr_level, version, pack, size_bytes, downloaded_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    pack.module_id,
    userId,
    pack.module_title,
    pack.course_title,
    pack.cefr_level,
    pack.version,
    JSON.stringify(pack),
    pack.size_bytes,
    now,
  );
  return {
    moduleId: pack.module_id,
    title: pack.module_title,
    courseTitle: pack.course_title,
    level: pack.cefr_level,
    version: pack.version,
    sizeBytes: pack.size_bytes,
    downloadedAt: now,
  };
}

/** Whether a downloaded chapter is out of date (null when it can't be checked offline). */
export async function isOutdated(chapter: DownloadedChapter): Promise<boolean | null> {
  if (!api) return null;
  try {
    const latest = await unwrap(
      api.GET("/v1/offline/chapters/{module_id}/version", {
        params: { path: { module_id: chapter.moduleId } },
      }),
    );
    return latest.version !== chapter.version;
  } catch {
    return null;
  }
}

/** Removes a chapter, and the recordings no other downloaded chapter uses. */
export function removeChapter(userId: string, moduleId: string) {
  db().runSync("DELETE FROM chapters WHERE user_id = ? AND module_id = ?", userId, moduleId);
  removeUnusedAudio();
}

export function removeAllChapters(userId: string) {
  db().runSync("DELETE FROM chapters WHERE user_id = ?", userId);
  removeUnusedAudio();
}

function removeUnusedAudio() {
  const used = new Set<string>();
  for (const row of db().getAllSync<{ pack: string }>("SELECT pack FROM chapters")) {
    for (const a of (JSON.parse(row.pack) as ChapterPack).audio) used.add(a.id);
  }
  for (const row of db().getAllSync<{ asset_id: string; uri: string }>(
    "SELECT asset_id, uri FROM audio_files",
  )) {
    if (used.has(row.asset_id)) continue;
    const file = new File(row.uri);
    if (file.exists) file.delete();
    db().runSync("DELETE FROM audio_files WHERE asset_id = ?", row.asset_id);
  }
}
