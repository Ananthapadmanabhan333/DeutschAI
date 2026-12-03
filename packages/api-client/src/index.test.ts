import { describe, expect, it } from "vitest";

import { ApiError, createApiClient, getReadiness, isProblemDetails, unwrap } from "./index";

function recordingFetch(response: Response) {
  const requests: Request[] = [];
  const fetchImpl = async (input: Request | string | URL, init?: RequestInit) => {
    requests.push(input instanceof Request ? input : new Request(input, init));
    return response.clone();
  };
  return { requests, fetchImpl: fetchImpl as typeof fetch };
}

describe("createApiClient", () => {
  it("calls the typed health endpoint and parses the response", async () => {
    const { requests, fetchImpl } = recordingFetch(Response.json({ status: "ok" }));
    const api = createApiClient({ baseUrl: "http://api.test/", fetch: fetchImpl });
    const { data, error } = await api.GET("/health/live");
    expect(error).toBeUndefined();
    expect(data).toEqual({ status: "ok" });
    expect(requests[0]!.url).toBe("http://api.test/health/live");
  });

  it("adds the bearer token and request ID", async () => {
    const { requests, fetchImpl } = recordingFetch(
      Response.json({ user_id: "u", role: "authenticated", aal: "aal1", app_roles: [] }),
    );
    const api = createApiClient({
      baseUrl: "http://api.test",
      fetch: fetchImpl,
      getAccessToken: async () => "token-123",
      createRequestId: () => "req-1",
    });
    await api.GET("/v1/auth/whoami");
    expect(requests[0]!.headers.get("Authorization")).toBe("Bearer token-123");
    expect(requests[0]!.headers.get("X-Request-ID")).toBe("req-1");
  });

  it("omits the Authorization header when signed out", async () => {
    const { requests, fetchImpl } = recordingFetch(Response.json({ status: "ok" }));
    const api = createApiClient({
      baseUrl: "http://api.test",
      fetch: fetchImpl,
      getAccessToken: () => null,
    });
    await api.GET("/health/live");
    expect(requests[0]!.headers.has("Authorization")).toBe(false);
  });

  it("returns problem details as the error value", async () => {
    const problem = {
      type: "https://errors.deutschai.app/unauthenticated",
      title: "Authentication required",
      status: 401,
      code: "unauthenticated",
      correlation_id: "r-9",
    };
    const { fetchImpl } = recordingFetch(
      new Response(JSON.stringify(problem), {
        status: 401,
        headers: { "Content-Type": "application/problem+json" },
      }),
    );
    const api = createApiClient({ baseUrl: "http://api.test", fetch: fetchImpl });
    const { error } = await api.GET("/v1/auth/whoami");
    expect(isProblemDetails(error)).toBe(true);
    expect(error).toMatchObject({ code: "unauthenticated", correlation_id: "r-9" });
  });
});

describe("getReadiness", () => {
  const ok = { status: "ok", checks: { postgres: "ok", redis: "ok" } };
  const degraded = { status: "unavailable", checks: { postgres: "ok", redis: "unavailable" } };

  it("reports ok when every dependency is healthy", async () => {
    const { fetchImpl } = recordingFetch(Response.json(ok));
    const api = createApiClient({ baseUrl: "http://api.test", fetch: fetchImpl });
    await expect(getReadiness(api)).resolves.toEqual({
      state: "ok",
      checks: ok.checks,
      httpStatus: 200,
    });
  });

  it("reports degraded with the failing checks on 503", async () => {
    const { fetchImpl } = recordingFetch(Response.json(degraded, { status: 503 }));
    const api = createApiClient({ baseUrl: "http://api.test", fetch: fetchImpl });
    await expect(getReadiness(api)).resolves.toEqual({
      state: "degraded",
      checks: degraded.checks,
      httpStatus: 503,
    });
  });

  it("reports unreachable when the request fails", async () => {
    const failing = (async () => {
      throw new TypeError("fetch failed");
    }) as typeof fetch;
    const api = createApiClient({ baseUrl: "http://api.test", fetch: failing });
    await expect(getReadiness(api)).resolves.toEqual({
      state: "unreachable",
      checks: {},
      httpStatus: null,
    });
  });
});

describe("unwrap", () => {
  const ok = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

  it("returns data and turns problem details into an ApiError", async () => {
    expect(await unwrap(Promise.resolve({ data: { a: 1 }, response: ok({ a: 1 }) }))).toEqual({
      a: 1,
    });
    const problem = {
      type: "t",
      title: "Not found",
      status: 404,
      code: "not_found",
      correlation_id: "r1",
    };
    const error = await unwrap(
      Promise.resolve({ error: problem, response: ok(problem, 404) }),
    ).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(ApiError);
    expect(error).toMatchObject({
      status: 404,
      code: "not_found",
      correlationId: "r1",
      message: "Not found",
    });
  });

  it("reports a network failure as its own code", async () => {
    const error = await unwrap(Promise.reject(new TypeError("fetch failed"))).catch(
      (e: unknown) => e,
    );
    expect(error).toMatchObject({ code: "network_error", status: 0 });
  });
});
