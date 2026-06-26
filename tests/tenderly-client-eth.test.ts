import { describe, it, expect, vi, afterEach } from "vitest";
import { TenderlyClient } from "../src/tenderly-client.js";

const RPC_URL = "https://celo.gateway.tenderly.co/testkey";
const TX_HASH = "0x" + "a".repeat(64);
const ADDRESS = "0x" + "1".repeat(40);

function mockFetch(result: unknown): void {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      statusText: "OK",
      json: async () => ({ jsonrpc: "2.0", id: 1, result }),
    }),
  );
}

function captureBody(): () => unknown {
  return () => {
    const fetchMock = vi.mocked(fetch);
    const [, options] = fetchMock.mock.calls[0] as [string, RequestInit];
    return JSON.parse(options.body as string);
  };
}

describe("TenderlyClient — standard ETH methods", () => {
  afterEach(() => vi.unstubAllGlobals());

  describe("getTransactionByHash", () => {
    it("calls eth_getTransactionByHash with tx hash", async () => {
      const tx = { hash: TX_HASH, from: ADDRESS };
      mockFetch(tx);
      const client = new TenderlyClient(RPC_URL);
      const result = await client.getTransactionByHash(TX_HASH);
      expect(result).toEqual(tx);
      const body = captureBody()() as { method: string; params: string[] };
      expect(body.method).toBe("eth_getTransactionByHash");
      expect(body.params).toEqual([TX_HASH]);
    });

    it("returns null for unknown tx", async () => {
      mockFetch(null);
      const client = new TenderlyClient(RPC_URL);
      // null result triggers "no result" error since result === undefined check
      // Actually null is a valid result — test it returns null
      vi.stubGlobal(
        "fetch",
        vi.fn().mockResolvedValue({
          ok: true,
          status: 200,
          statusText: "OK",
          json: async () => ({ jsonrpc: "2.0", id: 1, result: null }),
        }),
      );
      const result = await client.getTransactionByHash(TX_HASH);
      expect(result).toBeNull();
    });
  });

  describe("getTransactionReceipt", () => {
    it("calls eth_getTransactionReceipt", async () => {
      const receipt = { transactionHash: TX_HASH, status: "0x1", logs: [] };
      mockFetch(receipt);
      const client = new TenderlyClient(RPC_URL);
      const result = await client.getTransactionReceipt(TX_HASH);
      expect(result).toEqual(receipt);
      const body = captureBody()() as { method: string; params: string[] };
      expect(body.method).toBe("eth_getTransactionReceipt");
      expect(body.params).toEqual([TX_HASH]);
    });
  });

  describe("getBlockByNumber", () => {
    it("calls eth_getBlockByNumber with tag and flag", async () => {
      const block = { number: "0x10d4f", transactions: [] };
      mockFetch(block);
      const client = new TenderlyClient(RPC_URL);
      const result = await client.getBlockByNumber("latest", false);
      expect(result).toEqual(block);
      const body = captureBody()() as { method: string; params: unknown[] };
      expect(body.method).toBe("eth_getBlockByNumber");
      expect(body.params).toEqual(["latest", false]);
    });

    it("passes true for full transactions", async () => {
      mockFetch({ number: "0x1", transactions: [] });
      const client = new TenderlyClient(RPC_URL);
      await client.getBlockByNumber("0x1", true);
      const body = captureBody()() as { params: unknown[] };
      expect(body.params[1]).toBe(true);
    });
  });

  describe("ethCall", () => {
    it("calls eth_call with params and block", async () => {
      mockFetch("0x000000000000000000000000000000000000000000000000000000000000002a");
      const client = new TenderlyClient(RPC_URL);
      const params = { to: ADDRESS, data: "0x70a08231" };
      const result = await client.ethCall(params, "latest");
      expect(result).toBe("0x000000000000000000000000000000000000000000000000000000000000002a");
      const body = captureBody()() as { method: string; params: unknown[] };
      expect(body.method).toBe("eth_call");
      expect(body.params[0]).toMatchObject(params);
      expect(body.params[1]).toBe("latest");
    });
  });

  describe("getLogs", () => {
    it("calls eth_getLogs with filter", async () => {
      const logs = [{ address: ADDRESS, topics: [], data: "0x" }];
      mockFetch(logs);
      const client = new TenderlyClient(RPC_URL);
      const filter = { address: ADDRESS, fromBlock: "0x0", toBlock: "latest" };
      const result = await client.getLogs(filter);
      expect(result).toEqual(logs);
      const body = captureBody()() as { method: string; params: unknown[] };
      expect(body.method).toBe("eth_getLogs");
      expect(body.params[0]).toMatchObject(filter);
    });
  });

  describe("getStorageAt", () => {
    it("calls eth_getStorageAt with padded slot", async () => {
      mockFetch("0x" + "0".repeat(62) + "2a");
      const client = new TenderlyClient(RPC_URL);
      const result = await client.getStorageAt(ADDRESS, "0x0", "latest");
      expect(result).toBe("0x" + "0".repeat(62) + "2a");
      const body = captureBody()() as { method: string; params: string[] };
      expect(body.method).toBe("eth_getStorageAt");
      expect(body.params[0]).toBe(ADDRESS);
      // slot should be padded to 32 bytes
      expect(body.params[1]).toBe("0x" + "0".repeat(64));
      expect(body.params[2]).toBe("latest");
    });

    it("pads a non-zero slot correctly", async () => {
      mockFetch("0x1");
      const client = new TenderlyClient(RPC_URL);
      await client.getStorageAt(ADDRESS, "0x5", "latest");
      const body = captureBody()() as { params: string[] };
      expect(body.params[1]).toBe("0x" + "0".repeat(63) + "5");
    });
  });
});
