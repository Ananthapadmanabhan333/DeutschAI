import { render, screen } from "@testing-library/react-native";

import StatusScreen from "@/app/index";

const mockGet = jest.fn();

jest.mock("@/lib/api", () => ({ api: { GET: (...args: unknown[]) => mockGet(...args) } }));
jest.mock("@/lib/config", () => ({
  config: { apiUrl: "http://api.test", supabase: null, problems: [] },
}));
jest.mock("@/lib/logger", () => ({ logger: { warn: jest.fn() } }));

describe("StatusScreen", () => {
  beforeEach(() => mockGet.mockReset());

  it("shows the live readiness result from the API", async () => {
    mockGet.mockResolvedValue({
      data: { status: "ok", checks: { postgres: "ok", redis: "ok" } },
      error: undefined,
      response: { status: 200 },
    });
    await render(<StatusScreen />);
    expect(await screen.findByText("API ready")).toBeTruthy();
    expect(screen.getByText("postgres: ok")).toBeTruthy();
    expect(mockGet).toHaveBeenCalledWith("/health/ready");
  });

  it("says when the API cannot be reached", async () => {
    mockGet.mockRejectedValue(new TypeError("Network request failed"));
    await render(<StatusScreen />);
    expect(await screen.findByText("API unreachable")).toBeTruthy();
  });

  it("reports that Supabase is not configured", async () => {
    mockGet.mockResolvedValue({ data: undefined, error: undefined, response: { status: 500 } });
    await render(<StatusScreen />);
    expect(await screen.findByText("Supabase sessions: not configured")).toBeTruthy();
  });
});
