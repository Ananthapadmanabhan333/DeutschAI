import { ApiError, isProblemDetails, type ApiClientOptions } from "./index";

/** One server-sent event: its name and its JSON data. */
export interface ServerEvent {
  event: string;
  data: unknown;
}

/**
 * Splits a server-sent-event stream into events. Feed it text as it arrives; it returns the
 * events completed so far and keeps any partial event for the next chunk.
 */
export class EventParser {
  private buffer = "";

  push(chunk: string): ServerEvent[] {
    this.buffer += chunk.replace(/\r\n?/g, "\n");
    const events: ServerEvent[] = [];
    let end = this.buffer.indexOf("\n\n");
    while (end !== -1) {
      const block = this.buffer.slice(0, end);
      this.buffer = this.buffer.slice(end + 2);
      const parsed = parseBlock(block);
      if (parsed) events.push(parsed);
      end = this.buffer.indexOf("\n\n");
    }
    return events;
  }
}

function parseBlock(block: string): ServerEvent | null {
  let event = "message";
  const data: string[] = [];
  for (const line of block.split("\n")) {
    if (line === "" || line.startsWith(":")) continue;
    const colon = line.indexOf(":");
    const field = colon === -1 ? line : line.slice(0, colon);
    const value = colon === -1 ? "" : line.slice(colon + 1).replace(/^ /, "");
    if (field === "event") event = value;
    else if (field === "data") data.push(value);
  }
  if (data.length === 0) return null;
  const text = data.join("\n");
  try {
    return { event, data: JSON.parse(text) };
  } catch {
    return { event, data: text };
  }
}

export interface PostEventStreamOptions extends ApiClientOptions {
  path: string;
  body: unknown;
  onEvent: (event: ServerEvent) => void;
  signal?: AbortSignal;
}

/**
 * POSTs JSON and reads the server-sent events of the response as they arrive. Errors before
 * the stream starts throw an ApiError with the server's problem details, like `unwrap`.
 */
export async function postEventStream(options: PostEventStreamOptions): Promise<void> {
  const headers = new Headers({
    "Content-Type": "application/json",
    Accept: "text/event-stream",
  });
  const requestId = (options.createRequestId ?? (() => globalThis.crypto?.randomUUID?.()))();
  if (requestId) headers.set("X-Request-ID", requestId);
  const token = await options.getAccessToken?.();
  if (token) headers.set("Authorization", `Bearer ${token}`);

  const fetchImpl = options.fetch ?? globalThis.fetch;
  let response: Response;
  try {
    response = await fetchImpl(`${options.baseUrl.replace(/\/+$/, "")}${options.path}`, {
      method: "POST",
      headers,
      body: JSON.stringify(options.body),
      signal: options.signal,
    });
  } catch (error) {
    if (options.signal?.aborted) throw error;
    throw new ApiError({
      type: "about:blank",
      title: "Can't reach DeutschAI. Check your connection and try again.",
      status: 0,
      code: "network_error",
      correlation_id: null,
    });
  }
  if (!response.ok || !response.body) {
    const problem: unknown = await response.json().catch(() => null);
    if (isProblemDetails(problem)) throw new ApiError(problem);
    throw new ApiError({
      type: "about:blank",
      title: "Something went wrong. Try again.",
      status: response.status,
      code: "http_error",
      correlation_id: response.headers.get("x-request-id"),
    });
  }

  const parser = new EventParser();
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    for (const event of parser.push(value)) options.onEvent(event);
  }
  for (const event of parser.push("\n\n")) options.onEvent(event);
}
