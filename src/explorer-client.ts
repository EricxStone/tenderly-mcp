import type { ExplorerContractResult, ExplorerSourceFile } from "./types.js";

const UNVERIFIED_ABI = "Contract source code not verified";

export class ExplorerError extends Error {
  constructor(
    public readonly statusCode: number,
    message: string,
  ) {
    super(message);
    this.name = "ExplorerError";
  }
}

interface EtherscanResultItem {
  SourceCode: string;
  ABI: string;
  ContractName: string;
  CompilerVersion: string;
  OptimizationUsed: string;
  Runs: string;
  Proxy: string;
  Implementation: string;
}

interface EtherscanResponse {
  status: string;
  message: string;
  result: EtherscanResultItem[];
}

interface StandardJsonSources {
  [filename: string]: { content: string };
}

interface StandardJson {
  language?: string;
  sources?: StandardJsonSources;
}

export class ExplorerClient {
  constructor(
    private readonly explorerApiUrl: string,
    private readonly apiKey: string,
    private readonly chainId: number,
  ) {}

  async getContractSource(address: string): Promise<ExplorerContractResult> {
    const url = new URL(this.explorerApiUrl);
    url.searchParams.set("chainid", String(this.chainId));
    url.searchParams.set("module", "contract");
    url.searchParams.set("action", "getsourcecode");
    url.searchParams.set("address", address);
    url.searchParams.set("apikey", this.apiKey);

    let response: Response;
    try {
      response = await fetch(url.toString());
    } catch (err) {
      throw new ExplorerError(
        0,
        `Failed to reach explorer at ${this.explorerApiUrl}: ${String(err)}`,
      );
    }

    if (!response.ok) {
      throw new ExplorerError(
        response.status,
        `Explorer HTTP error: ${response.status} ${response.statusText}`,
      );
    }

    const json = (await response.json()) as EtherscanResponse;

    if (
      json.status === "0" ||
      !json.result ||
      json.result.length === 0 ||
      json.result[0].ABI === UNVERIFIED_ABI
    ) {
      throw new ExplorerError(
        404,
        `Contract ${address} is not verified on this explorer.`,
      );
    }

    const item = json.result[0];

    let abi: unknown[];
    try {
      abi = JSON.parse(item.ABI) as unknown[];
    } catch {
      throw new ExplorerError(
        0,
        `Failed to parse ABI for contract ${address}.`,
      );
    }

    const sourceFiles = this.parseSourceCode(
      item.SourceCode,
      item.ContractName,
    );
    const runs = parseInt(item.Runs, 10);

    return {
      contractName: item.ContractName,
      compilerVersion: item.CompilerVersion,
      optimizationUsed: item.OptimizationUsed === "1",
      runs: isNaN(runs) ? 0 : runs,
      abi,
      sourceFiles,
      isProxy: item.Proxy === "1",
      implementationAddress:
        item.Proxy === "1" && item.Implementation ? item.Implementation : null,
    };
  }

  private parseSourceCode(
    raw: string,
    contractName: string,
  ): ExplorerSourceFile[] {
    // Double-braced format: {{...}} — strip one layer of braces
    if (raw.startsWith("{{") && raw.endsWith("}}")) {
      const inner = raw.slice(1, -1);
      const parsed = tryParseJson<StandardJson>(inner);
      if (parsed?.sources) {
        return sourcesMapToFiles(parsed.sources);
      }
    }

    // Standard JSON format: { language: "Solidity", sources: { ... } }
    const parsed = tryParseJson<StandardJson>(raw);
    if (parsed?.sources) {
      return sourcesMapToFiles(parsed.sources);
    }

    // Plain single-file Solidity source
    return [{ filename: `${contractName}.sol`, content: raw }];
  }
}

function tryParseJson<T>(raw: string): T | null {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return null;
  }
}

function sourcesMapToFiles(sources: StandardJsonSources): ExplorerSourceFile[] {
  return Object.entries(sources).map(([filename, { content }]) => ({
    filename,
    content,
  }));
}
