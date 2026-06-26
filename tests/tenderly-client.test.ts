import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { TenderlyClient, TenderlyRpcError } from "../src/tenderly-client.js";

const TX_HASH = "0x" + "a".repeat(64);
const RPC_URL = "https://celo.gateway.tenderly.co/testkey";

function mockFetch(response: object, status = 200): void {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue({
      ok: status >= 200 && status < 300,
      status,
      statusText: status === 200 ? "OK" : "Error",
      json: async () => response,
    })
  );
}

describe("TenderlyClient", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe("traceTransaction", () => {
    it("calls tenderly_traceTransaction with the tx hash", async () => {
      const fakeTrace = { trace: [], logs: [] };
      mockFetch({ jsonrpc: "2.0", id: 1, result: fakeTrace });

      const client = new TenderlyClient(RPC_URL);
      const result = await client.traceTransaction(TX_HASH);

      expect(result).toEqual(fakeTrace);

      const fetchMock = vi.mocked(fetch);
      const [url, options] = fetchMock.mock.calls[0] as [string, RequestInit];
      expect(url).toBe(RPC_URL);
      const body = JSON.parse(options.body as string);
      expect(body.method).toBe("tenderly_traceTransaction");
      expect(body.params).toEqual([TX_HASH]);
    });

    it("throws TenderlyRpcError on RPC error response", async () => {
      mockFetch({
        jsonrpc: "2.0",
        id: 1,
        error: { code: -32602, message: "invalid argument: tx not found" },
      });

      const client = new TenderlyClient(RPC_URL);
      await expect(client.traceTransaction(TX_HASH)).rejects.toThrow(
        TenderlyRpcError
      );
      await expect(client.traceTransaction(TX_HASH)).rejects.toThrow(
        "tx not found"
      );
    });

    it("throws on HTTP error status", async () => {
      mockFetch({ error: "Unauthorized" }, 401);

      const client = new TenderlyClient(RPC_URL);
      await expect(client.traceTransaction(TX_HASH)).rejects.toThrow(
        "HTTP error: 401"
      );
    });

    it("throws on network failure", async () => {
      vi.stubGlobal(
        "fetch",
        vi.fn().mockRejectedValue(new Error("ECONNREFUSED"))
      );

      const client = new TenderlyClient(RPC_URL);
      await expect(client.traceTransaction(TX_HASH)).rejects.toThrow(
        "Failed to reach Tenderly RPC"
      );
    });

    it("redacts the access key from network-failure errors", async () => {
      vi.stubGlobal(
        "fetch",
        vi.fn().mockRejectedValue(new Error("ECONNREFUSED"))
      );

      const client = new TenderlyClient(RPC_URL);
      const error = await client
        .traceTransaction(TX_HASH)
        .catch((e: unknown) => e as Error);
      expect(error.message).not.toContain("testkey");
      expect(error.message).toContain("/***");
    });

    it("throws when result is missing", async () => {
      mockFetch({ jsonrpc: "2.0", id: 1 }); // no result, no error

      const client = new TenderlyClient(RPC_URL);
      await expect(client.traceTransaction(TX_HASH)).rejects.toThrow(
        "no result"
      );
    });
  });

  describe("simulateTransaction", () => {
    it("calls tenderly_simulateTransaction with correct params", async () => {
      const fakeTrace = { trace: [] };
      mockFetch({ jsonrpc: "2.0", id: 1, result: fakeTrace });

      const client = new TenderlyClient(RPC_URL);
      const params = {
        from: "0x" + "1".repeat(40),
        to: "0x" + "2".repeat(40),
        data: "0xdeadbeef",
        value: "0x0",
      };
      await client.simulateTransaction(params);

      const fetchMock = vi.mocked(fetch);
      const [, options] = fetchMock.mock.calls[0] as [string, RequestInit];
      const body = JSON.parse(options.body as string);
      expect(body.method).toBe("tenderly_simulateTransaction");
      expect(body.params[0]).toMatchObject(params);
      expect(body.params[1]).toBe("latest");
    });
  });

  describe("TenderlyRpcError", () => {
    it("has correct code and message", () => {
      const err = new TenderlyRpcError(-32000, "execution reverted", { reason: "OOG" });
      expect(err.code).toBe(-32000);
      expect(err.message).toBe("execution reverted");
      expect(err.data).toEqual({ reason: "OOG" });
      expect(err.name).toBe("TenderlyRpcError");
    });
  });
});
