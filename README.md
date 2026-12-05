# BTC Quantum Check

🇮🇹 [Italiano](#italiano) · 🇬🇧 [English](#english)

---

## Italiano

**BTC Quantum Check** è un'app web gratuita e open source che mostra, output per output, se la **chiave pubblica** che protegge dei bitcoin è già **visibile on-chain**. Una chiave visibile è ciò che servirebbe a un futuro computer quantistico sufficientemente potente: è un indicatore di esposizione, non un allarme e non una previsione.

- Analizza un indirizzo mainnet (P2PK tramite chiave pubblica, P2PKH, P2SH, P2WPKH, P2WSH, P2TR).
- Stato per ogni UTXO con prova on-chain (txid, input/output) e verifica dell'hash.
- Italiano e inglese, report PDF e JSON, guida breve, metodologia, privacy.
- Nessun server nostro, nessun account, nessuna analytics. Non chiede mai seed o chiavi private.

### Avvio locale (Windows/macOS/Linux)
Requisiti: Node.js 20 o superiore.
```bash
npm install
npm run dev        # http://localhost:5173
npm test           # suite di test (fixture mainnet reali)
npm run build      # build statica in dist/
```
In PyCharm: apri la cartella del progetto; gli script npm compaiono nel pannello *npm*.

### Deploy (Cloudflare Pages)
Collega il repository in Cloudflare Pages → framework *None*, build command `npm run build`, output `dist`, variabile `NODE_VERSION=22`. Gli header di sicurezza sono in `public/_headers`. Variabili opzionali: vedi `.env.example`.

### Documentazione
[Piano di progetto e roadmap](docs/PROJECT_PLAN.md) · [Matrice di classificazione](docs/CLASSIFICATION_MATRIX.md) · [ADR](docs/adr) · [Threat model](docs/THREAT_MODEL.md) · [Report di verifica](docs/VERIFICATION_REPORT.md) · [Donazioni](docs/DONATIONS.md)

**Disclaimer:** strumento educativo. Non è consulenza finanziaria. "Esposizione non rilevata" non è una garanzia; "esposizione rilevata" non significa che una chiave privata sia stata ricavata.

---

## English

**BTC Quantum Check** is a free, open-source web app that shows, output by output, whether the **public key** protecting some bitcoin is already **visible on-chain**. A visible key is what a future, sufficiently powerful quantum computer would need: it is an exposure indicator, not an alarm and not a prediction.

- Analyzes one mainnet address (P2PK via public key, P2PKH, P2SH, P2WPKH, P2WSH, P2TR).
- Per-UTXO state with on-chain evidence (txid, input/output) and hash verification.
- Italian and English, PDF and JSON reports, short guide, methodology, privacy.
- No server of ours, no accounts, no analytics. Never asks for seeds or private keys.

### Run locally
Requires Node.js 20+.
```bash
npm install
npm run dev
npm test
npm run build
```

### Deploy (Cloudflare Pages)
Connect the repo in Cloudflare Pages → framework *None*, build `npm run build`, output `dist`, env `NODE_VERSION=22`. Security headers live in `public/_headers`. Optional variables: `.env.example`.

### Docs
[Project plan & roadmap](docs/PROJECT_PLAN.md) · [Classification matrix](docs/CLASSIFICATION_MATRIX.md) · [ADRs](docs/adr) · [Threat model](docs/THREAT_MODEL.md) · [Verification report](docs/VERIFICATION_REPORT.md) · [Donations](docs/DONATIONS.md)

**Disclaimer:** educational tool, not financial advice. "Not detected" is not a guarantee; "detected" does not mean a private key was recovered.

License: [MIT](LICENSE).
