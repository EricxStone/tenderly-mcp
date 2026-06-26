import { describe, it, expect } from "vitest";
import {
  formatTransaction,
  formatTransactionReceipt,
  formatBlock,
  formatEthCallResult,
  formatEthLogs,
  formatStorageSlot,
} from "../src/formatters.js";
import type {
  EthTransaction,
  EthTransactionReceipt,
  EthBlock,
  EthLog,
} from "../src/types.js";

const TX: EthTransaction = {
  hash: "0x" + "a".repeat(64),
  blockHash: "0x" + "b".repeat(64),
  blockNumber: "0x10d4f",
  transactionIndex: "0x3",
  from: "0x" + "1".repeat(40),
  to: "0x" + "2".repeat(40),
  value: "0xde0b6b3a7640000", // 1 ETH
  gas: "0x5208",
  gasPrice: "0x3b9aca00", // 1 gwei
  nonce: "0x7",
  input: "0xa9059cbb" + "0".repeat(120),
  type: "0x0",
};

const RECEIPT: EthTransactionReceipt = {
  transactionHash: "0x" + "a".repeat(64),
  blockHash: "0x" + "b".repeat(64),
  blockNumber: "0x10d4f",
  transactionIndex: "0x3",
  from: "0x" + "1".repeat(40),
  to: "0x" + "2".repeat(40),
  contractAddress: null,
  status: "0x1",
  gasUsed: "0x4000",
  cumulativeGasUsed: "0x8000",
  effectiveGasPrice: "0x3b9aca00",
  logs: [
    {
      address: "0x" + "2".repeat(40),
      topics: [
        "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef",
        "0x" + "1".repeat(64),
        "0x" + "3".repeat(64),
      ],
      data: "0x" + "0".repeat(62) + "64",
      blockNumber: "0x10d4f",
      transactionHash: "0x" + "a".repeat(64),
      transactionIndex: "0x3",
      logIndex: "0x0",
    },
  ],
};

const BLOCK: EthBlock = {
  number: "0x10d4f",
  hash: "0x" + "c".repeat(64),
  parentHash: "0x" + "d".repeat(64),
  timestamp: "0x65d2b3c0",
  miner: "0x" + "e".repeat(40),
  gasUsed: "0xbebc20",
  gasLimit: "0x1c9c380",
  baseFeePerGas: "0x3b9aca00",
  size: "0x4000",
  transactions: ["0x" + "a".repeat(64), "0x" + "f".repeat(64)],
};

describe("formatTransaction", () => {
  it("includes hash, from, to, value", () => {
    const result = formatTransaction(TX, "ETH");
    expect(result).toContain(TX.hash);
    expect(result).toContain(TX.from);
    expect(result).toContain(TX.to!);
    expect(result).toContain("ETH");
  });

  it("shows block number as decimal", () => {
    const result = formatTransaction(TX, "ETH");
    expect(result).toContain("68943"); // 0x10d4f
  });

  it("shows nonce as decimal", () => {
    const result = formatTransaction(TX, "ETH");
    expect(result).toContain("7");
  });

  it("shows input selector", () => {
    const result = formatTransaction(TX, "ETH");
    expect(result).toContain("0xa9059cbb");
  });

  it("shows pending for null blockNumber", () => {
    const pending = { ...TX, blockNumber: null, blockHash: null };
    const result = formatTransaction(pending, "ETH");
    expect(result).toContain("Pending");
  });

  it("shows contract creation when to is null", () => {
    const create = { ...TX, to: null };
    const result = formatTransaction(create, "ETH");
    expect(result).toContain("contract creation");
  });

  it("shows EIP-1559 label for type 0x2", () => {
    const eip1559 = {
      ...TX,
      type: "0x2",
      gasPrice: undefined,
      maxFeePerGas: "0x77359400",
      maxPriorityFeePerGas: "0x3b9aca00",
    };
    const result = formatTransaction(eip1559, "CELO");
    expect(result).toContain("EIP-1559");
  });
});

describe("formatTransactionReceipt", () => {
  it("shows success status", () => {
    const result = formatTransactionReceipt(RECEIPT, "ETH");
    expect(result).toContain("SUCCESS");
  });

  it("shows failure for status 0x0", () => {
    const failed = { ...RECEIPT, status: "0x0" };
    const result = formatTransactionReceipt(failed, "ETH");
    expect(result).toContain("FAILED");
  });

  it("includes gas used", () => {
    const result = formatTransactionReceipt(RECEIPT, "ETH");
    expect(result).toContain("16,384"); // 0x4000 = 16384
  });

  it("lists log topics", () => {
    const result = formatTransactionReceipt(RECEIPT, "ETH");
    expect(result).toContain("0xddf252ad");
  });

  it("shows contract address for deployments", () => {
    const deploy = { ...RECEIPT, contractAddress: "0x" + "9".repeat(40) };
    const result = formatTransactionReceipt(deploy, "ETH");
    expect(result).toContain("Contract Deployed");
    expect(result).toContain(deploy.contractAddress);
  });

  it("truncates logs beyond 50", () => {
    const manyLogs = Array.from({ length: 55 }, (_, i) => ({
      ...RECEIPT.logs[0],
      logIndex: `0x${i}`,
    }));
    const result = formatTransactionReceipt(
      { ...RECEIPT, logs: manyLogs },
      "ETH",
    );
    expect(result).toContain("5 more logs");
  });
});

describe("formatBlock", () => {
  it("shows block number as decimal", () => {
    const result = formatBlock(BLOCK, false);
    expect(result).toContain("68943");
  });

  it("shows miner", () => {
    const result = formatBlock(BLOCK, false);
    expect(result).toContain(BLOCK.miner);
  });

  it("shows tx count", () => {
    const result = formatBlock(BLOCK, false);
    expect(result).toContain("2");
  });

  it("lists tx hashes when include_transactions=true", () => {
    const result = formatBlock(BLOCK, true);
    expect(result).toContain("0x" + "a".repeat(64));
  });

  it("shows hint when include_transactions=false and txs exist", () => {
    const result = formatBlock(BLOCK, false);
    expect(result).toContain("include_transactions=true");
  });

  it("truncates tx list beyond 10", () => {
    const manyTxs = Array.from(
      { length: 15 },
      (_, i) => `0x${i.toString(16).padStart(64, "0")}`,
    );
    const result = formatBlock({ ...BLOCK, transactions: manyTxs }, true);
    expect(result).toContain("5 more");
  });
});

describe("formatEthCallResult", () => {
  it("includes contract address and selector", () => {
    const result = formatEthCallResult(
      "0x000000000000000000000000000000000000000000000000000000000000002a",
      "0x" + "2".repeat(40),
      "0x70a08231",
      "latest",
    );
    expect(result).toContain("0x" + "2".repeat(40));
    expect(result).toContain("0x70a08231");
  });

  it("shows raw hex result", () => {
    const result = formatEthCallResult(
      "0xaabbcc",
      "0x" + "2".repeat(40),
      "0x",
      "latest",
    );
    expect(result).toContain("0xaabbcc");
  });

  it("shows 0 bytes for empty result", () => {
    const result = formatEthCallResult(
      "0x",
      "0x" + "2".repeat(40),
      "0x",
      "latest",
    );
    expect(result).toContain("0 bytes");
  });
});

describe("formatEthLogs", () => {
  const logs: EthLog[] = [
    {
      address: "0x" + "2".repeat(40),
      topics: [
        "0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef",
      ],
      data: "0x64",
      blockNumber: "0x10d4f",
      transactionHash: "0x" + "a".repeat(64),
    },
  ];

  it("shows log count", () => {
    const result = formatEthLogs(logs);
    expect(result).toContain("1 total");
  });

  it("shows address and topic", () => {
    const result = formatEthLogs(logs);
    expect(result).toContain("0x" + "2".repeat(40));
    expect(result).toContain("0xddf252ad");
  });

  it("handles empty logs", () => {
    const result = formatEthLogs([]);
    expect(result).toContain("No logs matched");
  });

  it("truncates beyond 50", () => {
    const many = Array.from({ length: 55 }, () => logs[0]);
    const result = formatEthLogs(many);
    expect(result).toContain("5 more logs");
  });
});

describe("formatStorageSlot", () => {
  it("shows address, slot, and value", () => {
    const result = formatStorageSlot(
      "0x" + "2".repeat(40),
      "0x0",
      "0x" + "0".repeat(62) + "2a",
      "latest",
    );
    expect(result).toContain("0x" + "2".repeat(40));
    expect(result).toContain("0x0");
    expect(result).toContain("42"); // 0x2a decimal
  });

  it("shows block", () => {
    const result = formatStorageSlot(
      "0x" + "1".repeat(40),
      "0x1",
      "0x0",
      "0x10d4f",
    );
    expect(result).toContain("0x10d4f");
  });
});
