import type { Network } from "./types.js";

// Etherscan v2 API — single URL for all supported chains, chain selected via ?chainid=
export const ETHERSCAN_V2_API_URL = "https://api.etherscan.io/v2/api";

export interface NetworkConfig {
  rpcUrl: string;
  name: string;
  nativeSymbol: string;
  chainId: number;
  explorerApiKey: string;
  explorerApiKeyEnvVar: string;
}

interface NetworkEntry {
  slug: string; // Tenderly gateway subdomain: https://<slug>.gateway.tenderly.co/<key>
  chainId: number; // EVM chain ID
  name: string;
  nativeSymbol: string;
  explorerApiKeyEnvVar: string;
}

// Network registry: maps Network identifiers to their Tenderly and chain metadata.
// To add a new network, append an entry here (and to SUPPORTED_NETWORKS in types.ts)
// — no other config changes needed.
//
// `slug` is the Tenderly Node RPC gateway subdomain, i.e. the `<slug>` in
// https://<slug>.gateway.tenderly.co/<access-key>. Every slug below has been
// verified live against the gateway (a valid slug returns HTTP 401 "access denied"
// for a request with no key; an invalid slug returns 404). All networks are mainnet
// chains that have Tenderly Node RPC support per
// https://docs.tenderly.co/platform/supported-networks.
//
// `explorerApiKeyEnvVar` uses the Etherscan v2 multichain API (one key, chain selected
// via ?chainid=). For chains not covered by Etherscan v2, the get_contract_source /
// get_contract_abi tools will report the contract as unverified; the Tenderly-backed
// tracing/simulation tools work regardless.
export const NETWORK_REGISTRY: Record<Network, NetworkEntry> = {
  ethereum: {
    slug: "mainnet",
    chainId: 1,
    name: "Ethereum Mainnet",
    nativeSymbol: "ETH",
    explorerApiKeyEnvVar: "ETHERSCAN_API_KEY",
  },
  apechain: {
    slug: "apechain",
    chainId: 33139,
    name: "ApeChain",
    nativeSymbol: "APE",
    explorerApiKeyEnvVar: "ETHERSCAN_API_KEY",
  },
  apexfusion: {
    slug: "af-nexus-mainnet",
    chainId: 9069,
    name: "ApexFusion Nexus",
    nativeSymbol: "APEX",
    explorerApiKeyEnvVar: "ETHERSCAN_API_KEY",
  },
  arbitrum: {
    slug: "arbitrum",
    chainId: 42161,
    name: "Arbitrum One",
    nativeSymbol: "ETH",
    explorerApiKeyEnvVar: "ETHERSCAN_API_KEY",
  },
  avalanche: {
    slug: "avalanche-mainnet",
    chainId: 43114,
    name: "Avalanche C-Chain",
    nativeSymbol: "AVAX",
    explorerApiKeyEnvVar: "ETHERSCAN_API_KEY",
  },
  base: {
    slug: "base",
    chainId: 8453,
    name: "Base",
    nativeSymbol: "ETH",
    explorerApiKeyEnvVar: "ETHERSCAN_API_KEY",
  },
  berachain: {
    slug: "berachain",
    chainId: 80094,
    name: "Berachain",
    nativeSymbol: "BERA",
    explorerApiKeyEnvVar: "ETHERSCAN_API_KEY",
  },
  blast: {
    slug: "blast",
    chainId: 81457,
    name: "Blast",
    nativeSymbol: "ETH",
    explorerApiKeyEnvVar: "ETHERSCAN_API_KEY",
  },
  bob: {
    slug: "bob",
    chainId: 60808,
    name: "BOB",
    nativeSymbol: "ETH",
    explorerApiKeyEnvVar: "ETHERSCAN_API_KEY",
  },
  boba: {
    slug: "boba-ethereum",
    chainId: 288,
    name: "Boba Ethereum",
    nativeSymbol: "ETH",
    explorerApiKeyEnvVar: "ETHERSCAN_API_KEY",
  },
  celo: {
    slug: "celo",
    chainId: 42220,
    name: "Celo",
    nativeSymbol: "CELO",
    explorerApiKeyEnvVar: "ETHERSCAN_API_KEY",
  },
  conflux: {
    slug: "cfx-espace",
    chainId: 1030,
    name: "Conflux eSpace",
    nativeSymbol: "CFX",
    explorerApiKeyEnvVar: "ETHERSCAN_API_KEY",
  },
  flare: {
    slug: "flare",
    chainId: 14,
    name: "Flare",
    nativeSymbol: "FLR",
    explorerApiKeyEnvVar: "ETHERSCAN_API_KEY",
  },
  fraxtal: {
    slug: "fraxtal",
    chainId: 252,
    name: "Fraxtal",
    nativeSymbol: "frxETH",
    explorerApiKeyEnvVar: "ETHERSCAN_API_KEY",
  },
  gnosis: {
    slug: "gnosis",
    chainId: 100,
    name: "Gnosis Chain",
    nativeSymbol: "XDAI",
    explorerApiKeyEnvVar: "ETHERSCAN_API_KEY",
  },
  immutable: {
    slug: "immutable",
    chainId: 13371,
    name: "Immutable zkEVM",
    nativeSymbol: "IMX",
    explorerApiKeyEnvVar: "ETHERSCAN_API_KEY",
  },
  ink: {
    slug: "ink",
    chainId: 57073,
    name: "Ink",
    nativeSymbol: "ETH",
    explorerApiKeyEnvVar: "ETHERSCAN_API_KEY",
  },
  katana: {
    slug: "katana",
    chainId: 747474,
    name: "Katana",
    nativeSymbol: "ETH",
    explorerApiKeyEnvVar: "ETHERSCAN_API_KEY",
  },
  lens: {
    slug: "lens",
    chainId: 232,
    name: "Lens",
    nativeSymbol: "GHO",
    explorerApiKeyEnvVar: "ETHERSCAN_API_KEY",
  },
  linea: {
    slug: "linea",
    chainId: 59144,
    name: "Linea",
    nativeSymbol: "ETH",
    explorerApiKeyEnvVar: "ETHERSCAN_API_KEY",
  },
  lisk: {
    slug: "lisk",
    chainId: 1135,
    name: "Lisk",
    nativeSymbol: "ETH",
    explorerApiKeyEnvVar: "ETHERSCAN_API_KEY",
  },
  mantle: {
    slug: "mantle",
    chainId: 5000,
    name: "Mantle",
    nativeSymbol: "MNT",
    explorerApiKeyEnvVar: "ETHERSCAN_API_KEY",
  },
  megaeth: {
    slug: "megaeth",
    chainId: 4326,
    name: "MegaETH",
    nativeSymbol: "ETH",
    explorerApiKeyEnvVar: "ETHERSCAN_API_KEY",
  },
  metis: {
    slug: "metis-andromeda",
    chainId: 1088,
    name: "Metis Andromeda",
    nativeSymbol: "METIS",
    explorerApiKeyEnvVar: "ETHERSCAN_API_KEY",
  },
  monad: {
    slug: "monad",
    chainId: 143,
    name: "Monad",
    nativeSymbol: "MON",
    explorerApiKeyEnvVar: "ETHERSCAN_API_KEY",
  },
  moonbeam: {
    slug: "moonbeam",
    chainId: 1284,
    name: "Moonbeam",
    nativeSymbol: "GLMR",
    explorerApiKeyEnvVar: "ETHERSCAN_API_KEY",
  },
  morph: {
    slug: "morph",
    chainId: 2818,
    name: "Morph",
    nativeSymbol: "ETH",
    explorerApiKeyEnvVar: "ETHERSCAN_API_KEY",
  },
  optimism: {
    slug: "optimism",
    chainId: 10,
    name: "Optimism",
    nativeSymbol: "ETH",
    explorerApiKeyEnvVar: "ETHERSCAN_API_KEY",
  },
  plasma: {
    slug: "plasma",
    chainId: 9745,
    name: "Plasma",
    nativeSymbol: "XPL",
    explorerApiKeyEnvVar: "ETHERSCAN_API_KEY",
  },
  polygon: {
    slug: "polygon",
    chainId: 137,
    name: "Polygon",
    nativeSymbol: "POL",
    explorerApiKeyEnvVar: "ETHERSCAN_API_KEY",
  },
  ronin: {
    slug: "ronin",
    chainId: 2020,
    name: "Ronin",
    nativeSymbol: "RON",
    explorerApiKeyEnvVar: "ETHERSCAN_API_KEY",
  },
  scroll: {
    slug: "scroll-mainnet",
    chainId: 534352,
    name: "Scroll",
    nativeSymbol: "ETH",
    explorerApiKeyEnvVar: "ETHERSCAN_API_KEY",
  },
  soneium: {
    slug: "soneium",
    chainId: 1868,
    name: "Soneium",
    nativeSymbol: "ETH",
    explorerApiKeyEnvVar: "ETHERSCAN_API_KEY",
  },
  sonic: {
    slug: "sonic",
    chainId: 146,
    name: "Sonic",
    nativeSymbol: "S",
    explorerApiKeyEnvVar: "ETHERSCAN_API_KEY",
  },
  stable: {
    slug: "stable",
    chainId: 988,
    name: "Stable",
    nativeSymbol: "USDT",
    explorerApiKeyEnvVar: "ETHERSCAN_API_KEY",
  },
  taiko: {
    slug: "taiko-mainnet",
    chainId: 167000,
    name: "Taiko",
    nativeSymbol: "ETH",
    explorerApiKeyEnvVar: "ETHERSCAN_API_KEY",
  },
  unichain: {
    slug: "unichain",
    chainId: 130,
    name: "Unichain",
    nativeSymbol: "ETH",
    explorerApiKeyEnvVar: "ETHERSCAN_API_KEY",
  },
  worldchain: {
    slug: "worldchain-mainnet",
    chainId: 480,
    name: "World Chain",
    nativeSymbol: "ETH",
    explorerApiKeyEnvVar: "ETHERSCAN_API_KEY",
  },
  xlayer: {
    slug: "xlayer",
    chainId: 196,
    name: "X Layer",
    nativeSymbol: "OKB",
    explorerApiKeyEnvVar: "ETHERSCAN_API_KEY",
  },
  zircuit: {
    slug: "zircuit",
    chainId: 48900,
    name: "Zircuit",
    nativeSymbol: "ETH",
    explorerApiKeyEnvVar: "ETHERSCAN_API_KEY",
  },
  zksync: {
    slug: "zksync",
    chainId: 324,
    name: "ZKsync",
    nativeSymbol: "ETH",
    explorerApiKeyEnvVar: "ETHERSCAN_API_KEY",
  },
};

export function buildNetworkConfig(): Record<Network, NetworkConfig> {
  const accessKey = process.env["TENDERLY_ACCESS_KEY"];
  if (!accessKey) {
    throw new Error(
      `Missing required environment variable: TENDERLY_ACCESS_KEY\n` +
        `Set it in your MCP config or .env file.\n` +
        `See .env.example for reference.`,
    );
  }

  const configs = {} as Record<Network, NetworkConfig>;
  for (const [network, entry] of Object.entries(NETWORK_REGISTRY) as [
    Network,
    NetworkEntry,
  ][]) {
    configs[network] = {
      rpcUrl: `https://${entry.slug}.gateway.tenderly.co/${accessKey}`,
      name: entry.name,
      nativeSymbol: entry.nativeSymbol,
      chainId: entry.chainId,
      explorerApiKey: process.env[entry.explorerApiKeyEnvVar] ?? "",
      explorerApiKeyEnvVar: entry.explorerApiKeyEnvVar,
    };
  }
  return configs;
}

export function getNetworkConfig(
  configs: Record<Network, NetworkConfig>,
  network: Network,
): NetworkConfig {
  const config = configs[network];
  if (!config) {
    throw new Error(
      `Unsupported network "${network}".\n` +
        `Supported networks: ${Object.keys(NETWORK_REGISTRY).join(", ")}`,
    );
  }
  return config;
}
