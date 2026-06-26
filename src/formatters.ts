import type {
  TenderlyTraceResponse,
  CallTrace,
  AssetChange,
  BalanceChange,
  StateChange,
  DecodedLog,
  EthTransaction,
  EthTransactionReceipt,
  EthBlock,
  EthLog,
  ExplorerContractResult,
} from "./types.js";

const MAX_VALUE_LENGTH = 120;

function truncate(value: string, max = MAX_VALUE_LENGTH): string {
  return value.length > max ? value.slice(0, max) + "…" : value;
}

function hexToDecimal(hex: string): string {
  try {
    return BigInt(hex).toString(10);
  } catch {
    return hex;
  }
}

function formatGas(hex: string | undefined): string {
  if (!hex) return "?";
  return Number(BigInt(hex)).toLocaleString();
}

function formatValue(hex: string | undefined, symbol: string): string {
  if (!hex || hex === "0x0" || hex === "0x00") return "";
  try {
    const wei = BigInt(hex);
    if (wei === 0n) return "";
    const ether = Number(wei) / 1e18;
    return ` [value: ${ether.toFixed(6)} ${symbol}]`;
  } catch {
    return ` [value: ${hex}]`;
  }
}

function formatDecodedCall(trace: CallTrace): string {
  if (trace.decodedInput?.functionName) {
    const params =
      trace.decodedInput.parameters
        ?.map((p) => `${p.name}: ${String(p.value)}`)
        .join(", ") ?? "";
    return `${trace.decodedInput.functionName}(${truncate(params)})`;
  }
  const inputData = trace.input ?? "0x";
  const selector = inputData.slice(0, 10);
  return selector === "0x" ? "(fallback/receive)" : `${selector}(…)`;
}

function renderCallTree(
  trace: CallTrace,
  indent: number,
  maxDepth: number,
  nativeSymbol: string,
): string[] {
  if (indent > maxDepth) {
    return [
      `${"  ".repeat(indent)}[… ${trace.calls?.length ?? 0} more calls truncated]`,
    ];
  }

  const prefix = "  ".repeat(indent);
  const callType = trace.type ?? "CALL";
  const to = trace.to ?? "(unknown)";
  const callSig = formatDecodedCall(trace);
  const gasUsed = formatGas(trace.gasUsed);
  const value = formatValue(trace.value, nativeSymbol);
  const reverted = trace.error
    ? ` ⚠ REVERTED: ${trace.revertReason ?? trace.error}`
    : "";

  const line = `${prefix}[${callType}] ${to} → ${callSig}${value} (gas: ${gasUsed})${reverted}`;
  const lines = [line];

  if (trace.calls && trace.calls.length > 0) {
    for (const child of trace.calls) {
      lines.push(...renderCallTree(child, indent + 1, maxDepth, nativeSymbol));
    }
  }

  return lines;
}

export function formatCallTrace(
  response: TenderlyTraceResponse,
  maxDepth: number,
  nativeSymbol: string,
): string {
  if (!response.trace || response.trace.length === 0) {
    return "No call trace available.";
  }

  const lines: string[] = ["## Call Trace\n"];
  for (const root of response.trace) {
    lines.push(...renderCallTree(root, 0, maxDepth, nativeSymbol));
  }

  return lines.join("\n");
}

export function formatAssetChanges(
  response: TenderlyTraceResponse,
  nativeSymbol: string,
): string {
  const assets = response.assetChanges;
  const balances = response.balanceChanges;

  const sections: string[] = ["## Asset & Balance Changes\n"];

  if (assets && assets.length > 0) {
    sections.push("### Token Transfers");
    for (const change of assets) {
      const symbol =
        change.assetInfo?.symbol ?? change.assetInfo?.standard ?? "Unknown";
      const from = change.from ?? "(mint)";
      const to = change.to ?? "(burn)";
      const amount = change.amount ?? change.rawAmount ?? "?";
      const usd = change.dollarValue ? ` (~$${change.dollarValue})` : "";
      sections.push(
        `- [${change.type ?? "TRANSFER"}] ${symbol}: ${from} → ${to} | ${amount}${usd}`,
      );
    }
  } else {
    sections.push("No token transfers.");
  }

  if (balances && balances.length > 0) {
    sections.push("\n### Native Balance Changes");
    for (const b of balances) {
      const addr = b.address ?? "?";
      const diff = b.difference ?? "?";
      const sign = diff.startsWith("-") ? "" : "+";
      sections.push(`- ${addr}: ${sign}${diff} wei`);
    }
  }

  return sections.join("\n");
}

export function formatLogs(response: TenderlyTraceResponse): string {
  const logs = response.logs;
  if (!logs || logs.length === 0) return "## Logs\n\nNo logs emitted.";

  const lines = ["## Logs\n"];
  logs.forEach((log, i) => {
    const name = log.name ?? "(anonymous)";
    lines.push(`### Log #${i + 1}: ${name}`);
    lines.push(`Address: ${log.raw?.address ?? "?"}`);
    if (log.inputs && log.inputs.length > 0) {
      for (const input of log.inputs) {
        lines.push(
          `  ${input.name} (${input.type}): ${truncate(String(input.value))}`,
        );
      }
    } else if (log.raw) {
      lines.push(`  Topics: ${log.raw.topics.join(", ")}`);
      lines.push(`  Data: ${truncate(log.raw.data)}`);
    }
    lines.push("");
  });

  return lines.join("\n");
}

export function formatStateChanges(response: TenderlyTraceResponse): string {
  const changes = response.stateChanges;
  if (!changes || changes.length === 0)
    return "## State Changes\n\nNo state changes.";

  const lines = ["## State Changes\n"];
  for (const change of changes) {
    const addr = change.address ?? "?";
    const slot = change.soltype?.name ?? "(slot)";
    const type = change.soltype?.type ?? "";
    lines.push(`**${addr}** — \`${slot}\` (${type})`);
    lines.push(
      `  Before: ${truncate(JSON.stringify(change.original) ?? "undefined")}`,
    );
    lines.push(
      `  After:  ${truncate(JSON.stringify(change.dirty) ?? "undefined")}`,
    );
    lines.push("");
  }

  return lines.join("\n");
}

// ── Standard ETH RPC formatters ───────────────────────────────────────────

function hexToTimestamp(hex: string): string {
  try {
    const unix = Number(BigInt(hex));
    return new Date(unix * 1000).toUTCString();
  } catch {
    return hex;
  }
}

function hexToGwei(hex: string | undefined): string {
  if (!hex) return "?";
  try {
    const wei = BigInt(hex);
    return (Number(wei) / 1e9).toFixed(2) + " gwei";
  } catch {
    return hex;
  }
}

function tryDecodeHex(hex: string): string {
  try {
    const bytes = Buffer.from(hex.slice(2), "hex");
    const text = bytes.toString("utf8");
    // Only show if it looks like printable text
    if (/^[\x20-\x7E]+$/.test(text)) return ` (utf8: "${text}")`;
  } catch {
    // ignore
  }
  return "";
}

export function formatTransaction(
  tx: EthTransaction,
  nativeSymbol: string,
): string {
  const pending = tx.blockNumber === null;
  const lines = [
    `# Transaction`,
    `**Hash:** \`${tx.hash}\``,
    `**Status:** ${pending ? "⏳ Pending" : "Included in block"}`,
    `**Block:** ${tx.blockNumber ? hexToDecimal(tx.blockNumber) : "pending"} (index ${tx.transactionIndex ?? "?"})`,
    `**From:** ${tx.from}`,
    `**To:** ${tx.to ?? "(contract creation)"}`,
    `**Value:** ${formatValue(tx.value, nativeSymbol).trim() || "0"}`,
    `**Nonce:** ${hexToDecimal(tx.nonce)}`,
    `**Gas Limit:** ${formatGas(tx.gas)}`,
    tx.gasPrice
      ? `**Gas Price:** ${hexToGwei(tx.gasPrice)}`
      : `**Max Fee:** ${hexToGwei(tx.maxFeePerGas)} | **Priority Fee:** ${hexToGwei(tx.maxPriorityFeePerGas)}`,
    `**Type:** ${tx.type ? hexToDecimal(tx.type) : "0"} (${tx.type === "0x2" ? "EIP-1559" : tx.type === "0x1" ? "EIP-2930" : "legacy"})`,
    `**Input:** ${tx.input} ${tx.input.length > 10 ? `(${(tx.input.length - 2) / 2} bytes, selector: ${tx.input.slice(0, 10)})` : "(empty)"}`,
  ];
  return lines.join("\n");
}

export function formatTransactionReceipt(
  receipt: EthTransactionReceipt,
  nativeSymbol: string,
): string {
  const success = receipt.status === "0x1";
  const lines = [
    `# Transaction Receipt`,
    `**Hash:** \`${receipt.transactionHash}\``,
    `**Status:** ${success ? "✅ SUCCESS" : "❌ FAILED"}`,
    `**Block:** ${hexToDecimal(receipt.blockNumber)} (index ${hexToDecimal(receipt.transactionIndex)})`,
    `**From:** ${receipt.from}`,
    `**To:** ${receipt.to ?? "(contract creation)"}`,
    receipt.contractAddress
      ? `**Contract Deployed:** ${receipt.contractAddress}`
      : "",
    `**Gas Used:** ${formatGas(receipt.gasUsed)} / cumulative ${formatGas(receipt.cumulativeGasUsed)}`,
    receipt.effectiveGasPrice
      ? `**Effective Gas Price:** ${hexToGwei(receipt.effectiveGasPrice)}`
      : "",
    `**Logs:** ${receipt.logs.length} event(s)`,
  ].filter(Boolean);

  if (receipt.logs.length > 0) {
    lines.push("", "## Events");
    const display = receipt.logs.slice(0, 50);
    display.forEach((log, i) => {
      lines.push(`### Log #${i + 1}`);
      lines.push(`Address: ${log.address}`);
      log.topics.forEach((t, ti) => lines.push(`  Topic[${ti}]: ${t}`));
      if (log.data && log.data !== "0x") {
        lines.push(`  Data: ${truncate(log.data)}`);
      }
    });
    if (receipt.logs.length > 50) {
      lines.push(`\n… and ${receipt.logs.length - 50} more logs (truncated)`);
    }
  }

  return lines.join("\n");
}

export function formatBlock(
  block: EthBlock,
  includeTransactions: boolean,
): string {
  const txCount = block.transactions.length;
  const lines = [
    `# Block ${block.number ? hexToDecimal(block.number) : "pending"}`,
    `**Hash:** \`${block.hash ?? "pending"}\``,
    `**Parent:** \`${block.parentHash}\``,
    `**Timestamp:** ${hexToTimestamp(block.timestamp)}`,
    `**Miner:** ${block.miner}`,
    `**Gas Used / Limit:** ${formatGas(block.gasUsed)} / ${formatGas(block.gasLimit)}`,
    block.baseFeePerGas
      ? `**Base Fee:** ${hexToGwei(block.baseFeePerGas)}`
      : "",
    `**Size:** ${hexToDecimal(block.size)} bytes`,
    `**Transactions:** ${txCount}`,
  ].filter(Boolean);

  if (includeTransactions && txCount > 0) {
    lines.push("", "## Transactions");
    const display = block.transactions.slice(0, 10);
    display.forEach((tx, i) => {
      if (typeof tx === "string") {
        lines.push(`${i + 1}. \`${tx}\``);
      } else {
        lines.push(
          `${i + 1}. \`${tx.hash}\` — ${tx.from} → ${tx.to ?? "(create)"} | value: ${tx.value}`,
        );
      }
    });
    if (txCount > 10) {
      lines.push(`… and ${txCount - 10} more (truncated)`);
    }
  } else if (!includeTransactions && txCount > 0) {
    lines.push("", `(Use include_transactions=true to see full tx list)`);
  }

  return lines.join("\n");
}

export function formatEthCallResult(
  result: string,
  to: string,
  data: string,
  block: string,
): string {
  const decoded = tryDecodeHex(result);
  return [
    `# eth_call Result`,
    `**Contract:** ${to}`,
    `**Selector:** ${data.slice(0, 10)}`,
    `**Block:** ${block}`,
    `**Raw Result:** \`${result}\`${decoded}`,
    `**Length:** ${result === "0x" ? 0 : (result.length - 2) / 2} bytes`,
  ].join("\n");
}

export function formatEthLogs(logs: EthLog[]): string {
  if (logs.length === 0) return "# Event Logs\n\nNo logs matched the filter.";

  const display = logs.slice(0, 50);
  const lines = [`# Event Logs (${logs.length} total)\n`];

  display.forEach((log, i) => {
    lines.push(`## Log #${i + 1}`);
    lines.push(`**Address:** ${log.address}`);
    if (log.blockNumber)
      lines.push(`**Block:** ${hexToDecimal(log.blockNumber)}`);
    if (log.transactionHash) lines.push(`**Tx:** \`${log.transactionHash}\``);
    log.topics.forEach((t, ti) => lines.push(`**Topic[${ti}]:** \`${t}\``));
    if (log.data && log.data !== "0x") {
      lines.push(`**Data:** \`${truncate(log.data)}\``);
    }
    lines.push("");
  });

  if (logs.length > 50) {
    lines.push(`… and ${logs.length - 50} more logs (truncated to 50)`);
  }

  return lines.join("\n");
}

// ── Contract source / ABI formatters ─────────────────────────────────────────

export function formatContractSource(
  address: string,
  networkName: string,
  result: ExplorerContractResult,
): string {
  const lines = [
    `# Contract Source Code`,
    `**Address:** ${address}`,
    `**Network:** ${networkName}`,
    `**Contract:** ${result.contractName}`,
    `**Compiler:** ${result.compilerVersion}`,
    `**Optimization:** ${result.optimizationUsed ? `Yes (${result.runs} runs)` : "No"}`,
  ];

  if (result.isProxy && result.implementationAddress) {
    lines.push(
      `**Proxy:** Yes → Implementation: \`${result.implementationAddress}\``,
    );
  }

  lines.push(`**Source files:** ${result.sourceFiles.length}`, "");

  for (const file of result.sourceFiles) {
    lines.push(`## ${file.filename}`);
    lines.push("```solidity");
    lines.push(file.content);
    lines.push("```");
    lines.push("");
  }

  return lines.join("\n");
}

export function formatContractAbi(
  address: string,
  networkName: string,
  abi: unknown[],
): string {
  return [
    `# Contract ABI`,
    `**Address:** ${address}`,
    `**Network:** ${networkName}`,
    `**Entries:** ${abi.length}`,
    "",
    "```json",
    JSON.stringify(abi, null, 2),
    "```",
  ].join("\n");
}

export function formatStorageSlot(
  address: string,
  slot: string,
  value: string,
  block: string,
): string {
  const decoded = tryDecodeHex(value);
  return [
    `# Storage Slot`,
    `**Contract:** ${address}`,
    `**Slot:** \`${slot}\``,
    `**Block:** ${block}`,
    `**Value (hex):** \`${value}\`${decoded}`,
    `**Value (uint256):** ${hexToDecimal(value)}`,
  ].join("\n");
}

export function formatFullTrace(
  txHash: string,
  network: string,
  response: TenderlyTraceResponse,
  nativeSymbol: string,
): string {
  const hasRevert = response.trace?.some((t) => t.error);
  const statusLine = hasRevert ? "❌ **REVERTED**" : "✅ **SUCCESS**";

  const sections = [
    `# Transaction Trace`,
    `**Hash:** \`${txHash}\``,
    `**Network:** ${network}`,
    `**Status:** ${statusLine}`,
    "",
    formatCallTrace(response, 10, nativeSymbol),
    "",
    formatLogs(response),
    "",
    formatAssetChanges(response, nativeSymbol),
    "",
    formatStateChanges(response),
  ];

  return sections.join("\n");
}
