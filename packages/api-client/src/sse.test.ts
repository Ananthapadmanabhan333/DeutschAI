import { describe, expect, it } from "vitest";

import { ApiError } from "./index";
import { EventParser, postEventStream, type ServerEvent } from "./sse";

function streamOf(chunks: string[], status = 200) {
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      const encoder = new TextEncoder();
      for (const chunk of chunks) controller.enqueue(encoder.encode(chunk));
      controller.close();
    },
  });
  return new Response(body, { status, headers: { "Content-Type": "text/event-stream" } });
}

describe("EventParser", () => {
  it("joins events split across chunks and parses their JSON", () => {
    const parser = new EventParser();
    expect(parser.push('event: delta\ndata: {"text": "Gu')).toEqual([]);
    expect(parser.push('ten Tag"}\n\nevent: done\r\ndata: {}\r\n\r\n')).toEqual([
      { event: "delta", data: { text: "Guten Tag" } },
      { event: "done", data: {} },
    ]);
  });

  it("ignores comments and joins multi-line data", () => {
    const parser = new EventParser();
    expect(parser.push(": keep-alive\n\ndata: a\ndata: b\n\n")).toEqual([
      { event: "message", data: "a\nb" },
    ]);
  });
});

describe("postEventStream", () => {
  it("posts JSON with the token and delivers each event in order", async () => {
    let request: Request | undefined;
    const events: ServerEvent[] = [];
    await postEventStream({
      baseUrl: "http://api.test/",
      path: "/v1/ai/conversations/c1/messages",
      body: { text: "Hallo" },
      getAccessToken: () => "token-1",
      createRequestId: () => "req-1",
      fetch: (async (input: RequestInfo | URL, init?: RequestInit) => {
        request = new Request(input, init);
        return streamOf([
          'event: delta\ndata: {"text":"Ha"}\n\nevent: del',
          'ta\ndata: {"text":"llo"}\n\n',
        ]);
      }) as typeof fetch,
      onEvent: (event) => events.push(event),
    });
    expect(request!.url).toBe("http://api.test/v1/ai/conversations/c1/messages");
    expect(request!.headers.get("Authorization")).toBe("Bearer token-1");
    expect(request!.headers.get("X-Request-ID")).toBe("req-1");
    expect(await request!.json()).toEqual({ text: "Hallo" });
    expect(events.map((e) => (e.data as { text: string }).text).join("")).toBe("Hallo");
  });

  it("throws the server's problem details before the stream starts", async () => {
    const problem = {
      type: "https://errors.deutschai.app/ai_rate_limited",
      title: "Too many AI requests",
      status: 429,
      code: "ai_rate_limited",
      correlation_id: "req-9",
    };
    const call = postEventStream({
      baseUrl: "http://api.test",
      path: "/x",
      body: {},
      fetch: (async () => Response.json(problem, { status: 429 })) as typeof fetch,
      onEvent: () => undefined,
    });
    await expect(call).rejects.toBeInstanceOf(ApiError);
    await expect(call).rejects.toMatchObject({ code: "ai_rate_limited", status: 429 });
  });

  it("reports an unreachable server as a network error", async () => {
    const call = postEventStream({
      baseUrl: "http://api.test",
      path: "/x",
      body: {},
      fetch: (async () => {
        throw new TypeError("fetch failed");
      }) as typeof fetch,
      onEvent: () => undefined,
    });
    await expect(call).rejects.toMatchObject({ code: "network_error" });
  });
});
