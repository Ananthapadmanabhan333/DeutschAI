import * as SecureStore from "expo-secure-store";

import { CHUNK_SIZE, secureStorage } from "@/lib/secure-storage";

jest.mock("expo-secure-store", () => {
  const store = new Map<string, string>();
  return {
    __store: store,
    getItemAsync: jest.fn(async (key: string) => store.get(key) ?? null),
    setItemAsync: jest.fn(async (key: string, value: string) => {
      if (value.length > 2048) throw new Error("value too large for SecureStore");
      store.set(key, value);
    }),
    deleteItemAsync: jest.fn(async (key: string) => {
      store.delete(key);
    }),
  };
});

const store = (SecureStore as unknown as { __store: Map<string, string> }).__store;

beforeEach(() => store.clear());

describe("secureStorage", () => {
  it("round-trips a value larger than the SecureStore limit using chunks", async () => {
    const session = JSON.stringify({ access_token: "a".repeat(5000), refresh_token: "r" });
    await secureStorage.setItem("sb-test-auth-token", session);
    expect(await secureStorage.getItem("sb-test-auth-token")).toBe(session);
    expect(store.get("sb-test-auth-token.chunks")).toBe(
      String(Math.ceil(session.length / CHUNK_SIZE)),
    );
  });

  it("returns null for a missing key", async () => {
    expect(await secureStorage.getItem("absent")).toBeNull();
  });

  it("removes every chunk", async () => {
    await secureStorage.setItem("k", "x".repeat(CHUNK_SIZE * 2 + 1));
    await secureStorage.removeItem("k");
    expect([...store.keys()]).toEqual([]);
  });

  it("drops stale chunks when a shorter value replaces a longer one", async () => {
    await secureStorage.setItem("k", "x".repeat(CHUNK_SIZE * 3));
    await secureStorage.setItem("k", "short");
    expect(await secureStorage.getItem("k")).toBe("short");
    expect([...store.keys()].sort()).toEqual(["k.0", "k.chunks"]);
  });

  it("treats a partially written value as absent", async () => {
    await secureStorage.setItem("k", "x".repeat(CHUNK_SIZE * 2));
    store.delete("k.1");
    expect(await secureStorage.getItem("k")).toBeNull();
  });
});
