import {
  createWalletClient,
  createPublicClient,
  http,
  parseEther,
  defineChain,
  isAddress
} from "viem";
import { privateKeyToAccount } from "viem/accounts";

const chainId = Number(process.env.CHAIN_ID);
const rpcUrl = process.env.RPC_URL;

if (!rpcUrl) throw new Error("RPC_URL not set");
if (!process.env.FAUCET_PRIVATE_KEY) throw new Error("FAUCET_PRIVATE_KEY not set");

export const libertyChain = defineChain({
  id: chainId,
  name: "Liberty Chain Testnet",
  nativeCurrency: { name: "Liberty", symbol: "LBRTY", decimals: 18 },
  rpcUrls: { default: { http: [rpcUrl] } }
});

const account = privateKeyToAccount(process.env.FAUCET_PRIVATE_KEY);

export const publicClient = createPublicClient({
  chain: libertyChain,
  transport: http(rpcUrl)
});

export const walletClient = createWalletClient({
  account,
  chain: libertyChain,
  transport: http(rpcUrl)
});

export const faucetAddress = account.address;

export function validAddress(addr) {
  return typeof addr === "string" && isAddress(addr);
}

export async function sendDrip(toAddress) {
  const value = parseEther(process.env.DRIP_AMOUNT_ETH);
  const hash = await walletClient.sendTransaction({
    to: toAddress,
    value
  });
  return { hash, value };
}

export async function faucetBalance() {
  return publicClient.getBalance({ address: faucetAddress });
}
