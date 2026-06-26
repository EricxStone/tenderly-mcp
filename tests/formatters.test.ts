import { describe, it, expect } from "vitest";
import {
  formatCallTrace,
  formatAssetChanges,
  formatLogs,
  formatStateChanges,
  formatFullTrace,
} from "../src/formatters.js";
import type { TenderlyTraceResponse } from "../src/types.js";

const minimalTrace: TenderlyTraceResponse = {
  trace: [
    {
      type: "CALL",
      from: "0xabc",
      to: "0xdef",
      gas: "0x5208",
      gasUsed: "0x5208",
      input: "0x",
      output: "0x",
    },
  ],
};

const revertedTrace: TenderlyTraceResponse = {
  trace: [
    {
      type: "CALL",
      from: "0xabc",
      to: "0xdef",
      gas: "0x5208",
      gasUsed: "0x1000",
      input: "0xa9059cbb",
      error: "execution reverted",
      revertReason: "ERC20: insufficient balance",
    },
  ],
};

const fullTrace: TenderlyTraceResponse = {
  trace: [
    {
      type: "CALL",
      from: "0xuser",
      to: "0xrouter",
      gasUsed: "0x186a0",
      input: "0xdeadbeef",
      decodedInput: {
        functionName: "swapExactTokensForTokens",
        parameters: [
          { name: "amountIn", type: "uint256", value: "1000000000000000000" },
          { name: "amountOutMin", type: "uint256", value: "900000000000000000" },
        ],
      },
      calls: [
        {
          type: "STATICCALL",
          from: "0xrouter",
          to: "0xpool",
          gasUsed: "0x1388",
          input: "0x",
        },
      ],
    },
  ],
  logs: [
    {
      name: "Transfer",
      inputs: [
        { name: "from", type: "address", value: "0xuser" },
        { name: "to", type: "address", value: "0xpool" },
        { name: "value", type: "uint256", value: "1000000000000000000" },
      ],
      raw: { address: "0xtoken", topics: ["0xddf252ad"], data: "0x" },
    },
  ],
  assetChanges: [
    {
      assetInfo: { symbol: "USDC", decimals: 6 },
      type: "TRANSFER",
      from: "0xuser",
      to: "0xpool",
      amount: "1000.0",
      dollarValue: "1000.00",
    },
  ],
  balanceChanges: [
    { address: "0xuser", difference: "-21000", original: "1000000", dirty: "979000" },
  ],
  stateChanges: [
    {
      address: "0xtoken",
      soltype: { name: "balances", type: "mapping(address => uint256)" },
      original: "5000",
      dirty: "4000",
    },
  ],
};

describe("formatCallTrace", () => {
  it("renders a minimal call", () => {
    const result = formatCallTrace(minimalTrace, 5, "ETH");
    expect(result).toContain("CALL");
    expect(result).toContain("0xdef");
  });

  it("marks reverted calls", () => {
    const result = formatCallTrace(revertedTrace, 5, "ETH");
    expect(result).toContain("REVERTED");
    expect(result).toContain("ERC20: insufficient balance");
  });

  it("renders decoded function name", () => {
    const result = formatCallTrace(fullTrace, 5, "ETH");
    expect(result).toContain("swapExactTokensForTokens");
  });

  it("renders nested calls", () => {
    const result = formatCallTrace(fullTrace, 5, "ETH");
    expect(result).toContain("STATICCALL");
    expect(result).toContain("0xpool");
  });

  it("truncates below max depth", () => {
    const result = formatCallTrace(fullTrace, 0, "ETH");
    expect(result).toContain("truncated");
  });

  it("returns fallback when no trace", () => {
    const result = formatCallTrace({ trace: [] }, 5, "ETH");
    expect(result).toContain("No call trace");
  });
});

describe("formatAssetChanges", () => {
  it("shows token transfers", () => {
    const result = formatAssetChanges(fullTrace, "ETH");
    expect(result).toContain("USDC");
    expect(result).toContain("0xuser");
    expect(result).toContain("0xpool");
    expect(result).toContain("1000.0");
  });

  it("shows dollar value", () => {
    const result = formatAssetChanges(fullTrace, "ETH");
    expect(result).toContain("$1000.00");
  });

  it("shows native balance changes", () => {
    const result = formatAssetChanges(fullTrace, "ETH");
    expect(result).toContain("-21000");
    expect(result).toContain("0xuser");
  });

  it("handles empty changes gracefully", () => {
    const result = formatAssetChanges(minimalTrace, "ETH");
    expect(result).toContain("No token transfers");
  });
});

describe("formatLogs", () => {
  it("renders decoded log fields", () => {
    const result = formatLogs(fullTrace);
    expect(result).toContain("Transfer");
    expect(result).toContain("0xuser");
    expect(result).toContain("uint256");
  });

  it("handles no logs", () => {
    const result = formatLogs(minimalTrace);
    expect(result).toContain("No logs emitted");
  });
});

describe("formatStateChanges", () => {
  it("renders slot name and values", () => {
    const result = formatStateChanges(fullTrace);
    expect(result).toContain("balances");
    expect(result).toContain("5000");
    expect(result).toContain("4000");
    expect(result).toContain("0xtoken");
  });

  it("handles no state changes", () => {
    const result = formatStateChanges(minimalTrace);
    expect(result).toContain("No state changes");
  });
});

describe("formatFullTrace", () => {
  it("includes hash, network, and status for success", () => {
    const result = formatFullTrace("0xabc123", "Ethereum Mainnet", minimalTrace, "ETH");
    expect(result).toContain("0xabc123");
    expect(result).toContain("Ethereum Mainnet");
    expect(result).toContain("SUCCESS");
  });

  it("shows REVERTED status", () => {
    const result = formatFullTrace("0xabc123", "Celo", revertedTrace, "CELO");
    expect(result).toContain("REVERTED");
  });

  it("includes all sections", () => {
    const result = formatFullTrace("0xhash", "Celo", fullTrace, "CELO");
    expect(result).toContain("Call Trace");
    expect(result).toContain("Logs");
    expect(result).toContain("Asset");
    expect(result).toContain("State Changes");
  });
});
