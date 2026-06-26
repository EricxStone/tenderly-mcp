import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { TenderlyClient, TenderlyRpcError } from "./tenderly-client.js";
import { ExplorerClient, ExplorerError } from "./explorer-client.js";
import {
  formatFullTrace,
  formatCallTrace,
  formatAssetChanges,
  formatTransaction,
  formatTransactionReceipt,
  formatBlock,
  formatEthCallResult,
  formatEthLogs,
  formatStorageSlot,
  formatContractSource,
  formatContractAbi,
} from "./formatters.js";
import {
  buildNetworkConfig,
  getNetworkConfig,
  ETHERSCAN_V2_API_URL,
} from "./config.js";
import {
  TraceTransactionInput,
  GetCallTraceInput,
  GetAssetChangesInput,
  SimulateTransactionInput,
  GetTransactionInput,
  GetTransactionReceiptInput,
  GetBlockInput,
  EthCallInput,
  GetLogsInput,
  GetStorageAtInput,
  GetContractSourceInput,
  GetContractAbiInput,
  type Network,
} from "./types.js";
import type { NetworkConfig } from "./config.js";

function clientFor(
  configs: Record<Network, NetworkConfig>,
  network: Network,
): { client: TenderlyClient; config: NetworkConfig } {
  const config = getNetworkConfig(configs, network);
  return { client: new TenderlyClient(config.rpcUrl), config };
}

function wrapError(err: unknown): string {
  if (err instanceof TenderlyRpcError) {
    return `Tenderly RPC error (${err.code}): ${err.message}`;
  }
  if (err instanceof Error) {
    return err.message;
  }
  return String(err);
}

export function registerTools(server: McpServer): void {
  const networkConfigs = buildNetworkConfig();
  // ExplorerClient is instantiated per-call (needs per-network API key)

  // ── trace_transaction ──────────────────────────────────────────────────────
  server.registerTool(
    "trace_transaction",
    {
      description:
        "Fetch a full transaction trace from Tenderly: decoded call tree, logs, asset changes, state changes, and balance changes. Use this to understand what a transaction did and why it succeeded or reverted.",
      inputSchema: TraceTransactionInput.shape,
    },
    async ({ tx_hash, network }) => {
      try {
        const { client, config } = clientFor(networkConfigs, network);
        const trace = await client.traceTransaction(tx_hash);
        const text = formatFullTrace(
          tx_hash,
          config.name,
          trace,
          config.nativeSymbol,
        );
        return { content: [{ type: "text", text }] };
      } catch (err) {
        return {
          content: [{ type: "text", text: `Error: ${wrapError(err)}` }],
          isError: true,
        };
      }
    },
  );

  // ── get_call_trace ─────────────────────────────────────────────────────────
  server.registerTool(
    "get_call_trace",
    {
      description:
        "Fetch only the call tree for a transaction. Less verbose than trace_transaction — useful when you just need to see which contracts were called and in what order.",
      inputSchema: GetCallTraceInput.shape,
    },
    async ({ tx_hash, network, max_depth }) => {
      try {
        const { client, config } = clientFor(networkConfigs, network);
        const trace = await client.traceTransaction(tx_hash);
        const hasRevert = trace.trace?.some((t) => t.error);
        const statusLine = hasRevert ? "❌ REVERTED" : "✅ SUCCESS";
        const header = `# Call Trace — ${tx_hash}\nNetwork: ${config.name} | Status: ${statusLine}\n`;
        const text =
          header + formatCallTrace(trace, max_depth, config.nativeSymbol);
        return { content: [{ type: "text", text }] };
      } catch (err) {
        return {
          content: [{ type: "text", text: `Error: ${wrapError(err)}` }],
          isError: true,
        };
      }
    },
  );

  // ── get_asset_changes ──────────────────────────────────────────────────────
  server.registerTool(
    "get_asset_changes",
    {
      description:
        "Fetch only the asset and balance changes for a transaction. Shows token transfers (ERC-20, ERC-721, ERC-1155) and native currency movements without the full call trace noise.",
      inputSchema: GetAssetChangesInput.shape,
    },
    async ({ tx_hash, network }) => {
      try {
        const { client, config } = clientFor(networkConfigs, network);
        const trace = await client.traceTransaction(tx_hash);
        const header = `# Asset Changes — ${tx_hash}\nNetwork: ${config.name}\n`;
        const text = header + formatAssetChanges(trace, config.nativeSymbol);
        return { content: [{ type: "text", text }] };
      } catch (err) {
        return {
          content: [{ type: "text", text: `Error: ${wrapError(err)}` }],
          isError: true,
        };
      }
    },
  );

  // ── simulate_transaction ───────────────────────────────────────────────────
  server.registerTool(
    "simulate_transaction",
    {
      description:
        "Simulate a transaction using Tenderly without broadcasting it to the network. Returns the full trace as if the transaction had been executed. Useful for debugging failing transactions or previewing outcomes.",
      inputSchema: SimulateTransactionInput.shape,
    },
    async ({ from, to, data, value, gas, network }) => {
      try {
        const { client, config } = clientFor(networkConfigs, network);
        const trace = await client.simulateTransaction({
          from,
          to,
          data,
          value,
          gas,
        });
        const label = `[SIMULATION] ${from} → ${to}`;
        const text = formatFullTrace(
          label,
          config.name,
          trace,
          config.nativeSymbol,
        );
        return { content: [{ type: "text", text }] };
      } catch (err) {
        return {
          content: [{ type: "text", text: `Error: ${wrapError(err)}` }],
          isError: true,
        };
      }
    },
  );

  // ── get_transaction ────────────────────────────────────────────────────────
  server.registerTool(
    "get_transaction",
    {
      description:
        "Fetch raw transaction data by hash: from/to, value, gas price, nonce, input calldata, and type. Use before a trace to understand transaction parameters.",
      inputSchema: GetTransactionInput.shape,
    },
    async ({ tx_hash, network }) => {
      try {
        const { client, config } = clientFor(networkConfigs, network);
        const tx = await client.getTransactionByHash(tx_hash);
        if (!tx) {
          return {
            content: [
              {
                type: "text",
                text: `Transaction ${tx_hash} not found on ${config.name}.`,
              },
            ],
            isError: true,
          };
        }
        const text = formatTransaction(tx, config.nativeSymbol);
        return { content: [{ type: "text", text }] };
      } catch (err) {
        return {
          content: [{ type: "text", text: `Error: ${wrapError(err)}` }],
          isError: true,
        };
      }
    },
  );

  // ── get_transaction_receipt ────────────────────────────────────────────────
  server.registerTool(
    "get_transaction_receipt",
    {
      description:
        "Fetch the transaction receipt: execution status (success/fail), gas used, contract address if deployment, and all emitted event logs with topics and data.",
      inputSchema: GetTransactionReceiptInput.shape,
    },
    async ({ tx_hash, network }) => {
      try {
        const { client, config } = clientFor(networkConfigs, network);
        const receipt = await client.getTransactionReceipt(tx_hash);
        if (!receipt) {
          return {
            content: [
              {
                type: "text",
                text: `Receipt for ${tx_hash} not found — transaction may be pending.`,
              },
            ],
            isError: true,
          };
        }
        const text = formatTransactionReceipt(receipt, config.nativeSymbol);
        return { content: [{ type: "text", text }] };
      } catch (err) {
        return {
          content: [{ type: "text", text: `Error: ${wrapError(err)}` }],
          isError: true,
        };
      }
    },
  );

  // ── get_block ──────────────────────────────────────────────────────────────
  server.registerTool(
    "get_block",
    {
      description:
        'Fetch block details: number, timestamp, miner, gas used/limit, base fee, and transaction list. Use block tag "latest", "earliest", or a hex block number.',
      inputSchema: GetBlockInput.shape,
    },
    async ({ block, include_transactions, network }) => {
      try {
        const { client, config } = clientFor(networkConfigs, network);
        const blockData = await client.getBlockByNumber(
          block,
          include_transactions,
        );
        if (!blockData) {
          return {
            content: [
              {
                type: "text",
                text: `Block "${block}" not found on ${config.name}.`,
              },
            ],
            isError: true,
          };
        }
        const text = formatBlock(blockData, include_transactions);
        return { content: [{ type: "text", text }] };
      } catch (err) {
        return {
          content: [{ type: "text", text: `Error: ${wrapError(err)}` }],
          isError: true,
        };
      }
    },
  );

  // ── eth_call ───────────────────────────────────────────────────────────────
  server.registerTool(
    "eth_call",
    {
      description:
        "Execute a read-only contract call without creating a transaction. Useful for reading contract state, calling view functions, or checking return values at a specific block.",
      inputSchema: EthCallInput.shape,
    },
    async ({ to, data, from, value, block, network }) => {
      try {
        const { client } = clientFor(networkConfigs, network);
        const result = await client.ethCall(
          { to, data, ...(from ? { from } : {}), value },
          block,
        );
        const text = formatEthCallResult(result, to, data, block);
        return { content: [{ type: "text", text }] };
      } catch (err) {
        return {
          content: [{ type: "text", text: `Error: ${wrapError(err)}` }],
          isError: true,
        };
      }
    },
  );

  // ── get_logs ───────────────────────────────────────────────────────────────
  server.registerTool(
    "get_logs",
    {
      description:
        "Query event logs by contract address, topic filters, and block range. Use to find all events emitted by a contract or matching a specific event signature.",
      inputSchema: GetLogsInput.shape,
    },
    async ({ address, topics, from_block, to_block, network }) => {
      try {
        const { client } = clientFor(networkConfigs, network);
        const logs = await client.getLogs({
          ...(address !== undefined ? { address } : {}),
          ...(topics !== undefined ? { topics } : {}),
          fromBlock: from_block,
          toBlock: to_block,
        });
        const text = formatEthLogs(logs);
        return { content: [{ type: "text", text }] };
      } catch (err) {
        return {
          content: [{ type: "text", text: `Error: ${wrapError(err)}` }],
          isError: true,
        };
      }
    },
  );

  // ── get_storage_at ─────────────────────────────────────────────────────────
  server.registerTool(
    "get_storage_at",
    {
      description:
        "Read a raw 32-byte storage slot from a contract at a given block. Useful for inspecting contract internals when ABI is unavailable or for verifying storage layout.",
      inputSchema: GetStorageAtInput.shape,
    },
    async ({ address, slot, block, network }) => {
      try {
        const { client } = clientFor(networkConfigs, network);
        const value = await client.getStorageAt(address, slot, block);
        const text = formatStorageSlot(address, slot, value, block);
        return { content: [{ type: "text", text }] };
      } catch (err) {
        return {
          content: [{ type: "text", text: `Error: ${wrapError(err)}` }],
          isError: true,
        };
      }
    },
  );

  // ── get_contract_source ────────────────────────────────────────────────────
  server.registerTool(
    "get_contract_source",
    {
      description:
        "Fetch verified Solidity source code for a contract from Etherscan (or the chain's equivalent block explorer). Returns all source files, compiler info, and proxy details. Requires the relevant ETHERSCAN_API_KEY_* environment variable to be set.",
      inputSchema: GetContractSourceInput.shape,
    },
    async ({ address, network }) => {
      try {
        const config = getNetworkConfig(networkConfigs, network);
        if (!config.explorerApiKey) {
          return {
            content: [
              {
                type: "text",
                text: `Error: Missing API key. Set the ${config.explorerApiKeyEnvVar} environment variable.`,
              },
            ],
            isError: true,
          };
        }
        const explorer = new ExplorerClient(
          ETHERSCAN_V2_API_URL,
          config.explorerApiKey,
          config.chainId,
        );
        const result = await explorer.getContractSource(address);
        const text = formatContractSource(address, config.name, result);
        return { content: [{ type: "text", text }] };
      } catch (err) {
        if (err instanceof ExplorerError) {
          return {
            content: [{ type: "text", text: `Error: ${err.message}` }],
            isError: true,
          };
        }
        return {
          content: [{ type: "text", text: `Error: ${wrapError(err)}` }],
          isError: true,
        };
      }
    },
  );

  // ── get_contract_abi ───────────────────────────────────────────────────────
  server.registerTool(
    "get_contract_abi",
    {
      description:
        "Fetch the ABI for a verified contract from Etherscan (or the chain's equivalent block explorer). Returns the full ABI as JSON. Requires the relevant ETHERSCAN_API_KEY_* environment variable to be set.",
      inputSchema: GetContractAbiInput.shape,
    },
    async ({ address, network }) => {
      try {
        const config = getNetworkConfig(networkConfigs, network);
        if (!config.explorerApiKey) {
          return {
            content: [
              {
                type: "text",
                text: `Error: Missing API key. Set the ${config.explorerApiKeyEnvVar} environment variable.`,
              },
            ],
            isError: true,
          };
        }
        const explorer = new ExplorerClient(
          ETHERSCAN_V2_API_URL,
          config.explorerApiKey,
          config.chainId,
        );
        const result = await explorer.getContractSource(address);
        const text = formatContractAbi(address, config.name, result.abi);
        return { content: [{ type: "text", text }] };
      } catch (err) {
        if (err instanceof ExplorerError) {
          return {
            content: [{ type: "text", text: `Error: ${err.message}` }],
            isError: true,
          };
        }
        return {
          content: [{ type: "text", text: `Error: ${wrapError(err)}` }],
          isError: true,
        };
      }
    },
  );
}
