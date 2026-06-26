import type {
  TenderlyTraceResponse,
  JsonRpcError,
  EthTransaction,
  EthTransactionReceipt,
  EthBlock,
  EthLog,
} from "./types.js";

interface JsonRpcRequest {
  jsonrpc: "2.0";
  id: number;
  method: string;
  params: unknown[];
}

interface JsonRpcResponse<T> {
  jsonrpc: "2.0";
  id: number;
  result?: T;
  error?: JsonRpcError;
}

export class TenderlyRpcError extends Error {
  constructor(
    public readonly code: number,
    message: string,
    public readonly data?: unknown,
  ) {
    super(message);
    this.name = "TenderlyRpcError";
  }
}

export class TenderlyClient {
  private readonly rpcUrl: string;
  private requestId = 1;

  constructor(rpcUrl: string) {
    this.rpcUrl = rpcUrl;
  }

  // The Tenderly gateway carries the access key as the final URL path segment.
  // Never surface the raw URL in errors/logs — redact the key before display.
  private get safeUrl(): string {
    return this.rpcUrl.replace(/\/[^/]*$/, "/***");
  }

  private async rpcCall<T>(method: string, params: unknown[]): Promise<T> {
    const body: JsonRpcRequest = {
      jsonrpc: "2.0",
      id: this.requestId++,
      method,
      params,
    };

    let response: Response;
    try {
      response = await fetch(this.rpcUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
    } catch (err) {
      throw new Error(
        `Failed to reach Tenderly RPC at ${this.safeUrl}: ${String(err)}`,
      );
    }

    if (!response.ok) {
      throw new Error(
        `Tenderly RPC HTTP error: ${response.status} ${response.statusText}`,
      );
    }

    const json = (await response.json()) as JsonRpcResponse<T>;

    if (json.error) {
      throw new TenderlyRpcError(
        json.error.code,
        json.error.message,
        json.error.data,
      );
    }

    if (json.result === undefined) {
      throw new Error(`Tenderly RPC returned no result for method: ${method}`);
    }

    return json.result;
  }

  async traceTransaction(txHash: string): Promise<TenderlyTraceResponse> {
    return this.rpcCall<TenderlyTraceResponse>("tenderly_traceTransaction", [
      txHash,
    ]);
  }

  async simulateTransaction(params: {
    from: string;
    to: string;
    data: string;
    value: string;
    gas?: string;
  }): Promise<TenderlyTraceResponse> {
    return this.rpcCall<TenderlyTraceResponse>("tenderly_simulateTransaction", [
      params,
      "latest",
    ]);
  }

  // ── Standard ETH RPC methods ───────────────────────────────────────────────

  async getTransactionByHash(txHash: string): Promise<EthTransaction | null> {
    return this.rpcCall<EthTransaction | null>("eth_getTransactionByHash", [
      txHash,
    ]);
  }

  async getTransactionReceipt(
    txHash: string,
  ): Promise<EthTransactionReceipt | null> {
    return this.rpcCall<EthTransactionReceipt | null>(
      "eth_getTransactionReceipt",
      [txHash],
    );
  }

  async getBlockByNumber(
    blockTag: string,
    includeTransactions: boolean,
  ): Promise<EthBlock | null> {
    return this.rpcCall<EthBlock | null>("eth_getBlockByNumber", [
      blockTag,
      includeTransactions,
    ]);
  }

  async ethCall(
    params: { to: string; data: string; from?: string; value?: string },
    block: string,
  ): Promise<string> {
    return this.rpcCall<string>("eth_call", [params, block]);
  }

  async getLogs(filter: {
    address?: string | string[];
    topics?: (string | string[] | null)[];
    fromBlock?: string;
    toBlock?: string;
  }): Promise<EthLog[]> {
    return this.rpcCall<EthLog[]>("eth_getLogs", [filter]);
  }

  async getStorageAt(
    address: string,
    slot: string,
    block: string,
  ): Promise<string> {
    const paddedSlot = "0x" + slot.slice(2).padStart(64, "0");
    return this.rpcCall<string>("eth_getStorageAt", [
      address,
      paddedSlot,
      block,
    ]);
  }
}
