import { describe, it, expect, vi, afterEach } from "vitest";
import { ExplorerClient, ExplorerError } from "../src/explorer-client.js";

const EXPLORER_URL = "https://api.etherscan.io/v2/api";
const API_KEY = "testkey123";
const CHAIN_ID = 1;
const ADDRESS = "0x" + "a".repeat(40);

const PLAIN_SOURCE =
  "// SPDX-License-Identifier: MIT\npragma solidity ^0.8.0;\ncontract Token {}";

const STANDARD_JSON_SOURCE = JSON.stringify({
  language: "Solidity",
  sources: {
    "Token.sol": { content: "pragma solidity ^0.8.0; contract Token {}" },
    "IERC20.sol": { content: "pragma solidity ^0.8.0; interface IERC20 {}" },
  },
});

const DOUBLE_BRACED_SOURCE = "{{" + STANDARD_JSON_SOURCE.slice(1, -1) + "}}";

const FAKE_ABI = [
  {
    type: "function",
    name: "transfer",
    inputs: [],
    outputs: [],
    stateMutability: "nonpayable",
  },
  { type: "event", name: "Transfer", inputs: [], anonymous: false },
];

function makeResponse(
  overrides: Partial<{
    SourceCode: string;
    ABI: string;
    ContractName: string;
    CompilerVersion: string;
    OptimizationUsed: string;
    Runs: string;
    Proxy: string;
    Implementation: string;
  }> = {},
): object {
  return {
    status: "1",
    message: "OK",
    result: [
      {
        SourceCode: PLAIN_SOURCE,
        ABI: JSON.stringify(FAKE_ABI),
        ContractName: "Token",
        CompilerVersion: "v0.8.20+commit.a1b79de6",
        OptimizationUsed: "1",
        Runs: "200",
        Proxy: "0",
        Implementation: "",
        ...overrides,
      },
    ],
  };
}

function mockFetch(body: unknown, status = 200): void {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue({
      ok: status >= 200 && status < 300,
      status,
      statusText: status === 200 ? "OK" : "Bad Request",
      json: async () => body,
    }),
  );
}

describe("ExplorerClient", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  describe("getContractSource", () => {
    it("builds the correct URL with query params", async () => {
      mockFetch(makeResponse());

      const client = new ExplorerClient(EXPLORER_URL, API_KEY, CHAIN_ID);
      await client.getContractSource(ADDRESS);

      const fetchMock = vi.mocked(fetch);
      const [url] = fetchMock.mock.calls[0] as [string];
      const parsed = new URL(url);
      expect(parsed.origin + parsed.pathname).toBe(EXPLORER_URL);
      expect(parsed.searchParams.get("chainid")).toBe(String(CHAIN_ID));
      expect(parsed.searchParams.get("module")).toBe("contract");
      expect(parsed.searchParams.get("action")).toBe("getsourcecode");
      expect(parsed.searchParams.get("address")).toBe(ADDRESS);
      expect(parsed.searchParams.get("apikey")).toBe(API_KEY);
    });

    it("parses plain single-file SourceCode", async () => {
      mockFetch(makeResponse({ SourceCode: PLAIN_SOURCE }));

      const client = new ExplorerClient(EXPLORER_URL, API_KEY, CHAIN_ID);
      const result = await client.getContractSource(ADDRESS);

      expect(result.sourceFiles).toHaveLength(1);
      expect(result.sourceFiles[0].filename).toBe("Token.sol");
      expect(result.sourceFiles[0].content).toBe(PLAIN_SOURCE);
    });

    it("parses Standard JSON SourceCode (multi-file)", async () => {
      mockFetch(makeResponse({ SourceCode: STANDARD_JSON_SOURCE }));

      const client = new ExplorerClient(EXPLORER_URL, API_KEY, CHAIN_ID);
      const result = await client.getContractSource(ADDRESS);

      expect(result.sourceFiles).toHaveLength(2);
      const filenames = result.sourceFiles.map((f) => f.filename);
      expect(filenames).toContain("Token.sol");
      expect(filenames).toContain("IERC20.sol");
    });

    it("parses double-braced {{...}} SourceCode format", async () => {
      mockFetch(makeResponse({ SourceCode: DOUBLE_BRACED_SOURCE }));

      const client = new ExplorerClient(EXPLORER_URL, API_KEY, CHAIN_ID);
      const result = await client.getContractSource(ADDRESS);

      expect(result.sourceFiles).toHaveLength(2);
      const filenames = result.sourceFiles.map((f) => f.filename);
      expect(filenames).toContain("Token.sol");
      expect(filenames).toContain("IERC20.sol");
    });

    it("returns correct metadata fields", async () => {
      mockFetch(
        makeResponse({
          ContractName: "MyToken",
          CompilerVersion: "v0.8.20+commit.a1b79de6",
          OptimizationUsed: "1",
          Runs: "999",
        }),
      );

      const client = new ExplorerClient(EXPLORER_URL, API_KEY, CHAIN_ID);
      const result = await client.getContractSource(ADDRESS);

      expect(result.contractName).toBe("MyToken");
      expect(result.compilerVersion).toBe("v0.8.20+commit.a1b79de6");
      expect(result.optimizationUsed).toBe(true);
      expect(result.runs).toBe(999);
    });

    it("returns optimizationUsed=false when OptimizationUsed is '0'", async () => {
      mockFetch(makeResponse({ OptimizationUsed: "0" }));

      const client = new ExplorerClient(EXPLORER_URL, API_KEY, CHAIN_ID);
      const result = await client.getContractSource(ADDRESS);

      expect(result.optimizationUsed).toBe(false);
    });

    it("parses the ABI JSON string into an array", async () => {
      mockFetch(makeResponse());

      const client = new ExplorerClient(EXPLORER_URL, API_KEY, CHAIN_ID);
      const result = await client.getContractSource(ADDRESS);

      expect(Array.isArray(result.abi)).toBe(true);
      expect(result.abi).toHaveLength(2);
    });

    it("detects proxy contracts and extracts implementation address", async () => {
      const implAddress = "0x" + "b".repeat(40);
      mockFetch(makeResponse({ Proxy: "1", Implementation: implAddress }));

      const client = new ExplorerClient(EXPLORER_URL, API_KEY, CHAIN_ID);
      const result = await client.getContractSource(ADDRESS);

      expect(result.isProxy).toBe(true);
      expect(result.implementationAddress).toBe(implAddress);
    });

    it("sets isProxy=false and implementationAddress=null for non-proxy", async () => {
      mockFetch(makeResponse({ Proxy: "0", Implementation: "" }));

      const client = new ExplorerClient(EXPLORER_URL, API_KEY, CHAIN_ID);
      const result = await client.getContractSource(ADDRESS);

      expect(result.isProxy).toBe(false);
      expect(result.implementationAddress).toBeNull();
    });

    it("throws ExplorerError when status is '0' (contract not verified)", async () => {
      mockFetch({
        status: "0",
        message: "NOTOK",
        result: "Contract source code not verified",
      });

      const client = new ExplorerClient(EXPLORER_URL, API_KEY, CHAIN_ID);
      await expect(client.getContractSource(ADDRESS)).rejects.toThrow(
        ExplorerError,
      );
      await expect(client.getContractSource(ADDRESS)).rejects.toThrow(
        "not verified",
      );
    });

    it("throws ExplorerError when ABI field indicates unverified contract", async () => {
      mockFetch(makeResponse({ ABI: "Contract source code not verified" }));

      const client = new ExplorerClient(EXPLORER_URL, API_KEY, CHAIN_ID);
      await expect(client.getContractSource(ADDRESS)).rejects.toThrow(
        ExplorerError,
      );
      await expect(client.getContractSource(ADDRESS)).rejects.toThrow(
        "not verified",
      );
    });

    it("throws ExplorerError on non-200 HTTP status", async () => {
      mockFetch({}, 429);

      const client = new ExplorerClient(EXPLORER_URL, API_KEY, CHAIN_ID);
      const err = await client
        .getContractSource(ADDRESS)
        .catch((e: unknown) => e);
      expect(err).toBeInstanceOf(ExplorerError);
      expect((err as ExplorerError).statusCode).toBe(429);
    });

    it("throws on network failure", async () => {
      vi.stubGlobal(
        "fetch",
        vi.fn().mockRejectedValue(new Error("ECONNREFUSED")),
      );

      const client = new ExplorerClient(EXPLORER_URL, API_KEY, CHAIN_ID);
      await expect(client.getContractSource(ADDRESS)).rejects.toThrow(
        "Failed to reach explorer",
      );
    });
  });
});
