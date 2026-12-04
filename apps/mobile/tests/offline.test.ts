import { File } from "expo-file-system";

import { clearOutbox, enqueue, flush, pending, recent } from "@/lib/offline/outbox";
import {
  chapterPack,
  downloadChapter,
  downloadedChapters,
  localAudio,
  offlineLesson,
  removeAllChapters,
  removeChapter,
} from "@/lib/offline/downloads";

const mockPost = jest.fn();
const mockGet = jest.fn();
jest.mock("@/lib/api", () => ({
  api: {
    POST: (...args: unknown[]) => mockPost(...args),
    GET: (...args: unknown[]) => mockGet(...args),
  },
}));

const ok = (data: unknown) =>
  Promise.resolve({ data, response: new Response(null, { status: 200 }) });

function pack(moduleId: string, audioIds: string[]) {
  return {
    module_id: moduleId,
    module_title: `Chapter ${moduleId}`,
    course_title: "A1",
    cefr_level: "A1",
    version: `v-${moduleId}`,
    size_bytes: 2048,
    lessons: [{ lesson: { id: `lesson-${moduleId}` }, exercises: [] }],
    audio: audioIds.map((id) => ({ id, url: `/media/${id}`, size_bytes: 1000 })),
  };
}

describe("outbox", () => {
  beforeEach(() => {
    clearOutbox("u1");
    clearOutbox("u2");
    mockPost.mockReset();
  });

  it("keeps each account's events apart, oldest first", () => {
    const first = enqueue("u1", "lesson.completed", { lesson_id: "l1" });
    enqueue("u2", "lesson.completed", { lesson_id: "l9" });
    const second = enqueue("u1", "review.answered", { card_id: "c1", rating: "good" });
    expect(pending("u1").map((e) => e.id)).toEqual([first.id, second.id]);
    expect(pending("u2")).toHaveLength(1);
  });

  it("uploads pending events and stores each outcome", async () => {
    const a = enqueue("u1", "lesson.completed", { lesson_id: "l1" });
    const b = enqueue("u1", "review.answered", { card_id: "c1", rating: "good" });
    mockPost.mockImplementation(() =>
      ok({
        outcomes: [
          { id: a.id, status: "applied", result: {} },
          { id: b.id, status: "rejected", result: { code: "card_not_found" } },
        ],
      }),
    );
    expect(await flush("u1")).toEqual({ sent: 2, applied: 1, rejected: 1 });
    expect(mockPost).toHaveBeenCalledTimes(1);
    expect(mockPost.mock.calls[0][1].body.events.map((e: { id: string }) => e.id)).toEqual([
      a.id,
      b.id,
    ]);
    expect(pending("u1")).toHaveLength(0);
    expect(recent("u1").find((e) => e.id === b.id)?.result).toEqual({ code: "card_not_found" });
  });

  it("leaves events pending and counts a failure when the upload fails", async () => {
    const a = enqueue("u1", "lesson.completed", { lesson_id: "l1" });
    mockPost.mockImplementation(() => Promise.reject(new TypeError("Network request failed")));
    await expect(flush("u1")).rejects.toThrow();
    const [event] = pending("u1");
    expect(event.id).toBe(a.id);
    expect(event.failures).toBe(1);
  });

  it("uploads in batches", async () => {
    for (let i = 0; i < 5; i += 1) enqueue("u1", "lesson.completed", { lesson_id: `l${i}` });
    mockPost.mockImplementation((_path: string, { body }: { body: { events: { id: string }[] } }) =>
      ok({ outcomes: body.events.map((e) => ({ id: e.id, status: "applied", result: {} })) }),
    );
    expect((await flush("u1", 2)).applied).toBe(5);
    expect(mockPost).toHaveBeenCalledTimes(3);
  });
});

describe("downloads", () => {
  beforeEach(() => {
    removeAllChapters("u1");
    removeAllChapters("u2");
    mockGet.mockReset();
  });

  it("stores a chapter and its recordings for offline use", async () => {
    mockGet.mockImplementation(() => ok(pack("m1", ["a1", "a2"])));
    const progress: number[] = [];
    const chapter = await downloadChapter("u1", "m1", (done) => progress.push(done));
    expect(chapter.version).toBe("v-m1");
    expect(progress).toEqual([0, 1, 2]);
    expect(downloadedChapters("u1").map((c) => c.moduleId)).toEqual(["m1"]);
    expect(downloadedChapters("u2")).toEqual([]);
    expect(chapterPack("u1", "m1")?.lessons).toHaveLength(1);
    expect(offlineLesson("u1", "lesson-m1")).not.toBeNull();
    expect(localAudio("a1")).toBe("file:///documents/audio/a1.audio");
  });

  it("downloads only recordings that aren't on the phone yet", async () => {
    mockGet.mockImplementation(() => ok(pack("m1", ["a1"])));
    await downloadChapter("u1", "m1");
    const before = (File.downloadFileAsync as jest.Mock).mock.calls.length;
    mockGet.mockImplementation(() => ok(pack("m2", ["a1", "a3"])));
    await downloadChapter("u1", "m2");
    expect((File.downloadFileAsync as jest.Mock).mock.calls.length - before).toBe(1);
  });

  it("keeps recordings another chapter still uses when one is removed", async () => {
    mockGet.mockImplementation(() => ok(pack("m1", ["a1", "a2"])));
    await downloadChapter("u1", "m1");
    mockGet.mockImplementation(() => ok(pack("m2", ["a2"])));
    await downloadChapter("u1", "m2");
    removeChapter("u1", "m1");
    expect(localAudio("a1")).toBeNull();
    expect(localAudio("a2")).not.toBeNull();
    expect(offlineLesson("u1", "lesson-m1")).toBeNull();
  });
});
