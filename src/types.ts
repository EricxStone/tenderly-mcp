import { z } from "zod";

// All Tenderly mainnet networks with Node RPC (gateway) support.
// Keep this list in sync with NETWORK_REGISTRY in config.ts — the keys must match.
export const SUPPORTED_NETWORKS = [
  "ethereum",
  "apechain",
  "apexfusion",
  "arbitrum",
  "avalanche",
  "base",
  "berachain",
  "blast",
  "bob",
  "boba",
  "celo",
  "conflux",
  "flare",
  "fraxtal",
  "gnosis",
  "immutable",
  "ink",
  "katana",
  "lens",
  "linea",
  "lisk",
  "mantle",
  "megaeth",
  "metis",
  "monad",
  "moonbeam",
  "morph",
  "optimism",
  "plasma",
  "polygon",
  "ronin",
  "scroll",
  "soneium",
  "sonic",
  "stable",
  "taiko",
  "unichain",
  "worldchain",
  "xlayer",
  "zircuit",
  "zksync",
] as const;
export type Network = (typeof SUPPORTED_NETWORKS)[number];

export const NetworkSchema = z
  .enum(SUPPORTED_NETWORKS)
  .default("ethereum")
  .describe(
    "EVM network to query. One of the supported Tenderly mainnet networks " +
      "(e.g. ethereum, arbitrum, optimism, base, polygon, avalanche, gnosis, " +
      "zksync, linea, scroll, mantle, sonic, berachain, unichain). " +
      "See the enum for the full list of supported values.",
  );

export const TxHashSchema = z
  .string()
  .regex(/^0x[0-9a-fA-F]{64}$/, "Must be a valid 32-byte hex transaction hash");

// Tool input schemas
export const TraceTransactionInput = z.object({
  tx_hash: TxHashSchema.describe("Transaction hash to trace"),
  network: NetworkSchema,
});

export const GetCallTraceInput = z.object({
  tx_hash: TxHashSchema.describe("Transaction hash to trace"),
  network: NetworkSchema,
  max_depth: z
    .number()
    .int()
    .min(1)
    .max(20)
    .default(5)
    .describe("Max call depth to display (default 5)"),
});

export const GetAssetChangesInput = z.object({
  tx_hash: TxHashSchema.describe("Transaction hash to trace"),
  network: NetworkSchema,
});

export const SimulateTransactionInput = z.object({
  from: z
    .string()
    .regex(/^0x[0-9a-fA-F]{40}$/, "Must be a valid 20-byte hex address")
    .describe("Sender address"),
  to: z
    .string()
    .regex(/^0x[0-9a-fA-F]{40}$/, "Must be a valid 20-byte hex address")
    .describe("Recipient address"),
  data: z
    .string()
    .regex(/^0x[0-9a-fA-F]*$/, "Must be valid hex calldata")
    .default("0x")
    .describe("Calldata (hex-encoded)"),
  value: z
    .string()
    .regex(/^0x[0-9a-fA-F]+$/, "Must be hex-encoded value in wei")
    .default("0x0")
    .describe("ETH/CELO value in wei (hex)"),
  gas: z
    .string()
    .regex(/^0x[0-9a-fA-F]+$/)
    .optional()
    .describe("Gas limit (hex). Omit for automatic estimation."),
  network: NetworkSchema,
});

export type TraceTransactionInput = z.infer<typeof TraceTransactionInput>;
export type GetCallTraceInput = z.infer<typeof GetCallTraceInput>;
export type GetAssetChangesInput = z.infer<typeof GetAssetChangesInput>;
export type SimulateTransactionInput = z.infer<typeof SimulateTransactionInput>;

// ── Standard ETH RPC input schemas ──────────────────────────────────────────

export const AddressSchema = z
  .string()
  .regex(/^0x[0-9a-fA-F]{40}$/, "Must be a valid 20-byte hex address");

const BlockTagSchema = z
  .string()
  .regex(
    /^(latest|earliest|pending|0x[0-9a-fA-F]+)$/,
    'Must be "latest", "earliest", "pending", or a hex block number',
  )
  .default("latest")
  .describe('Block tag or hex number (e.g. "latest", "0x10d4f")');

export const GetTransactionInput = z.object({
  tx_hash: TxHashSchema.describe("Transaction hash"),
  network: NetworkSchema,
});

export const GetTransactionReceiptInput = z.object({
  tx_hash: TxHashSchema.describe("Transaction hash"),
  network: NetworkSchema,
});

export const GetBlockInput = z.object({
  block: BlockTagSchema,
  include_transactions: z
    .boolean()
    .default(false)
    .describe("Include full transaction objects (default false = only hashes)"),
  network: NetworkSchema,
});

export const EthCallInput = z.object({
  to: AddressSchema.describe("Contract address to call"),
  data: z
    .string()
    .regex(/^0x[0-9a-fA-F]*$/, "Must be valid hex calldata")
    .default("0x")
    .describe("ABI-encoded calldata"),
  from: AddressSchema.optional().describe("Caller address (optional)"),
  value: z
    .string()
    .regex(/^0x[0-9a-fA-F]+$/)
    .default("0x0")
    .describe("Value in wei (hex)"),
  block: BlockTagSchema,
  network: NetworkSchema,
});

export const GetLogsInput = z.object({
  address: z
    .union([AddressSchema, z.array(AddressSchema)])
    .optional()
    .describe("Contract address(es) to filter by"),
  topics: z
    .array(z.union([z.string(), z.array(z.string()), z.null()]))
    .optional()
    .describe("Topic filters (null = wildcard)"),
  from_block: BlockTagSchema.describe("Start block").default("latest"),
  to_block: BlockTagSchema.describe("End block").default("latest"),
  network: NetworkSchema,
});

export const GetStorageAtInput = z.object({
  address: AddressSchema.describe("Contract address"),
  slot: z
    .string()
    .regex(
      /^0x[0-9a-fA-F]{1,64}$/,
      "Must be a hex storage slot (0x0 – 0x" + "f".repeat(64) + ")",
    )
    .describe("Storage slot index (hex)"),
  block: BlockTagSchema,
  network: NetworkSchema,
});

export type GetTransactionInput = z.infer<typeof GetTransactionInput>;
export type GetTransactionReceiptInput = z.infer<
  typeof GetTransactionReceiptInput
>;
export type GetBlockInput = z.infer<typeof GetBlockInput>;
export type EthCallInput = z.infer<typeof EthCallInput>;
export type GetLogsInput = z.infer<typeof GetLogsInput>;
export type GetStorageAtInput = z.infer<typeof GetStorageAtInput>;

// ── Contract source input schemas ────────────────────────────────────────────

export const GetContractSourceInput = z.object({
  address: AddressSchema.describe("Contract address"),
  network: NetworkSchema,
});

export const GetContractAbiInput = z.object({
  address: AddressSchema.describe("Contract address"),
  network: NetworkSchema,
});

export type GetContractSourceInput = z.infer<typeof GetContractSourceInput>;
export type GetContractAbiInput = z.infer<typeof GetContractAbiInput>;

// ── Explorer (Etherscan-compatible) response types ───────────────────────────

export interface ExplorerSourceFile {
  readonly filename: string;
  readonly content: string;
}

export interface ExplorerContractResult {
  readonly contractName: string;
  readonly compilerVersion: string;
  readonly optimizationUsed: boolean;
  readonly runs: number;
  readonly abi: unknown[];
  readonly sourceFiles: readonly ExplorerSourceFile[];
  readonly isProxy: boolean;
  readonly implementationAddress: string | null;
}

// Tenderly RPC response shapes (partial — only fields we use)
export interface TenderlyTraceResponse {
  trace: CallTrace[];
  logs?: DecodedLog[];
  assetChanges?: AssetChange[];
  stateChanges?: StateChange[];
  balanceChanges?: BalanceChange[];
}

export interface CallTrace {
  type: string; // CALL, STATICCALL, DELEGATECALL, CREATE, SELFDESTRUCT
  from: string;
  to: string;
  value?: string;
  gas?: string;
  gasUsed?: string;
  input?: string;
  output?: string;
  error?: string;
  revertReason?: string;
  calls?: CallTrace[];
  // Decoded fields (when ABI is available)
  decodedInput?: DecodedCall;
  decodedOutput?: DecodedCall;
}

export interface DecodedCall {
  functionName?: string;
  parameters?: DecodedParam[];
}

export interface DecodedParam {
  name: string;
  type: string;
  value: unknown;
}

export interface DecodedLog {
  name?: string;
  anonymous?: boolean;
  inputs?: DecodedParam[];
  raw?: {
    address: string;
    topics: string[];
    data: string;
  };
}

export interface AssetChange {
  assetInfo?: {
    standard?: string;
    type?: string;
    contractAddress?: string;
    symbol?: string;
    name?: string;
    decimals?: number;
  };
  type?: string;
  from?: string;
  to?: string;
  rawAmount?: string;
  amount?: string;
  dollarValue?: string;
}

export interface StateChange {
  address?: string;
  soltype?: { name?: string; type?: string };
  original?: unknown;
  dirty?: unknown;
}

export interface BalanceChange {
  address?: string;
  original?: string;
  dirty?: string;
  difference?: string;
}

export interface JsonRpcError {
  code: number;
  message: string;
  data?: unknown;
}

// ── Standard ETH RPC response types ─────────────────────────────────────────

export interface EthTransaction {
  hash: string;
  blockHash: string | null;
  blockNumber: string | null;
  transactionIndex: string | null;
  from: string;
  to: string | null;
  value: string;
  gas: string;
  gasPrice?: string;
  maxFeePerGas?: string;
  maxPriorityFeePerGas?: string;
  nonce: string;
  input: string;
  type?: string;
  chainId?: string;
  v?: string;
  r?: string;
  s?: string;
}

export interface EthTransactionReceipt {
  transactionHash: string;
  blockHash: string;
  blockNumber: string;
  transactionIndex: string;
  from: string;
  to: string | null;
  contractAddress: string | null;
  status: string; // "0x1" = success, "0x0" = failure
  gasUsed: string;
  cumulativeGasUsed: string;
  effectiveGasPrice?: string;
  logs: EthLog[];
  logsBloom?: string;
  type?: string;
}

export interface EthLog {
  address: string;
  topics: string[];
  data: string;
  blockNumber?: string;
  transactionHash?: string;
  transactionIndex?: string;
  blockHash?: string;
  logIndex?: string;
  removed?: boolean;
}

export interface EthBlock {
  number: string | null;
  hash: string | null;
  parentHash: string;
  timestamp: string;
  miner: string;
  gasUsed: string;
  gasLimit: string;
  baseFeePerGas?: string;
  difficulty?: string;
  totalDifficulty?: string;
  size: string;
  transactions: string[] | EthTransaction[];
  uncles?: string[];
  extraData?: string;
  nonce?: string;
}
