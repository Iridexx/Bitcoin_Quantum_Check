#!/usr/bin/env node
// Add real mainnet transactions to tests/fixtures/mainnet/txs.json.
// Usage: npm run fixture:capture -- <txid> [<txid> ...]
// Each raw tx is checked against its txid before being saved.
import { readFileSync, writeFileSync } from 'node:fs';
import { Transaction } from 'bitcoinjs-lib';

const API = process.env.ESPLORA_API_URL || 'https://mempool.space/api';
const FILE = new URL('../tests/fixtures/mainnet/txs.json', import.meta.url);
const data = JSON.parse(readFileSync(FILE, 'utf8'));

for (const txid of process.argv.slice(2)) {
  if (!/^[0-9a-f]{64}$/.test(txid)) throw new Error(`not a txid: ${txid}`);
  const hex = (await (await fetch(`${API}/tx/${txid}/hex`)).text()).trim();
  const id = Transaction.fromHex(hex).getId();
  if (id !== txid) throw new Error(`txid mismatch for ${txid}`);
  const status = await (await fetch(`${API}/tx/${txid}/status`)).json();
  data.txs[txid] = { blockHeight: status.block_height ?? 0, hex };
  process.stdout.write(`saved ${txid}\n`);
}
writeFileSync(FILE, JSON.stringify(data, null, 2) + '\n');
