import type { ExposureState, LimitationCode, ReasonCode, ScriptExposure, ScriptType, SummaryLabel } from '../core/model';
import type { InputErrorCode } from '../core/input/parseInput';
import type { ExplainKey } from '../ui/explain';

export const en = {
  meta: { lang: 'en', appName: 'BTC Quantum Check', tagline: 'See which of your bitcoin have a public key visible on-chain.' },
  nav: { analyze: 'Analyze', guide: 'Guide', methodology: 'Methodology', privacy: 'Privacy', donate: 'Support', source: 'Source code', language: 'Language' },
  home: {
    intro:
      'Paste a public Bitcoin address. We look at public blockchain data and tell you, output by output, whether the public key is already visible. ' +
      'A visible key is what a future, sufficiently powerful quantum computer would need. It is an indicator, not an alarm.',
    label: 'Bitcoin address (or public key hex)',
    placeholder: 'bc1q… / bc1p… / 1… / 3…',
    analyze: 'Analyze',
    cancel: 'Cancel',
    loading: 'Fetching public data and analyzing…',
    privacyNotice:
      'A Bitcoin address is public, but linking it to a person can reveal financial information. The analysis never needs private keys. Never enter a seed phrase or credentials. ' +
      'Your browser sends a hash of the address script directly to the data provider shown below; we have no server and store nothing.',
    walletModeSoon:
      'Coming later: analysis of a list of addresses, and analysis from an xpub (extended public key) or descriptor. For privacy, analysis from xpub will only work through the project\'s own Bitcoin node or through your own server, never through third-party services.',
  },
  inputErrors: {
    EMPTY: 'Enter an address.',
    TOO_LONG: 'Input too long for an address.',
    SECRET_DETECTED:
      'This looks like a SECRET (seed phrase or private key). It was not sent anywhere. Never type secrets into any website. If you exposed it, consider moving funds to a new wallet.',
    XPUB_NOT_SUPPORTED_YET:
      'Analysis from an xpub (extended public key) is not active yet. An xpub reveals every address derived from it, so we will enable it only through the project\'s own Bitcoin node or through a server you connect yourself, never through third-party services. Your xpub was not sent anywhere. For now, analyze one address at a time.',
    DESCRIPTOR_NOT_SUPPORTED_YET:
      'Analysis from output descriptors is not active yet. Like xpub, it will be enabled only through the project\'s own Bitcoin node or your own server. Nothing was sent anywhere.',
    WRONG_NETWORK: 'This is a testnet/regtest address. Only Bitcoin mainnet is supported for now.',
    HEX64_AMBIGUOUS: '64 hex characters could be a transaction id or a private key. Enter an address instead.',
    INVALID: 'Not a valid Bitcoin mainnet address (check for typos; checksum failed).',
  } satisfies Record<InputErrorCode, string>,
  sourceErrors: {
    NETWORK: 'Could not reach the data provider. Check your connection and retry.',
    RATE_LIMITED: 'The data provider is rate limiting requests. Wait a minute and retry.',
    BAD_RESPONSE: 'The data provider returned unexpected data. The analysis was stopped rather than guess.',
    ABORTED: 'Analysis cancelled.',
    TOO_MANY_TXS: 'This address has too much history for the public provider. Analysis not possible in this beta.',
    UNKNOWN: 'Unexpected error. The analysis was stopped.',
  },
  result: {
    title: 'Result',
    analyzedAt: 'Analyzed at',
    tipHeight: 'Block height',
    source: 'Data source',
    rules: 'Rules version',
    scriptType: 'Script type',
    utxos: 'Unspent outputs (UTXOs)',
    total: 'Total',
    exposed: 'With persistent exposure',
    noUtxos: 'This address currently holds no unspent outputs.',
    exportJson: 'Download JSON report',
    exportPdf: 'Download PDF report',
    table: { output: 'Output', amount: 'Amount', status: 'Status', state: 'Classification', why: 'Why', evidence: 'Evidence' },
    unconfirmed: 'unconfirmed',
    confirmedAt: 'block',
    showEvidence: 'Show evidence',
    keys: 'Public key(s)',
    script: 'Script',
    hashVerified: 'hash commitment verified',
    revelationsTitle: 'What this address has revealed on-chain',
    noRevelations: 'No public key or script revealed in the analyzed data.',
    limitationsTitle: 'Limits of this analysis',
    adviceTitle: 'Prudent recommendations',
    advice: [
      'Avoid address reuse: use a fresh receiving address every time (modern wallets do this automatically).',
      'Do not move funds in a hurry because of an alarm. No quantum computer able to break Bitcoin keys is known today.',
      'Never share seed phrases or private keys, and never type them into websites (including this one).',
      'If you plan to move funds, prefer a wallet you know and verify every address on the device.',
    ],
    p2mrNote: 'Witness version 2 with a 32-byte program matches the shape of BIP-360 (P2MR), which is a DRAFT and not active on mainnet (checked 2026-12-05).',
  },
  explainLabels: { title: 'What this means for you', found: 'What we found', risk: 'What the risk is', actions: 'What you can do', general: 'General rules' },
  explainIntro:
    'Important: no quantum computer able to derive a Bitcoin private key is known to exist today, and nobody can say when or if one will. What follows describes a possible future risk, so that you can decide calmly. It is not financial advice.',
  explain: {
    KEY_IN_OUTPUT_LEGACY: {
      found: 'These funds are locked directly to a public key written in clear on the blockchain (an old format, common in the first years of Bitcoin). Anyone can read that key, and it has been readable since the funds arrived.',
      risk: 'Today: no practical risk is known. In the future: a sufficiently powerful quantum computer could calculate the private key from this public key and spend the funds. Because the key is permanently visible, an attacker would have all the time they need. This is the most exposed situation.',
      actions: [
        'If you control these funds, plan to move them to a new address of a modern wallet that has never been used (for example one starting with bc1q). There the public key stays hidden behind a hash until you spend.',
        'There is no rush: do it calmly, with a wallet you know, checking the destination address on the device. Consider a small test amount first.',
        'After moving, do not use the old key or address again.',
      ],
    },
    KEY_IN_OUTPUT_TAPROOT: {
      found: 'This is a Taproot address (bc1p…). By design, a Taproot output contains a public key in clear from the moment the funds arrive. It is how Taproot works, not a mistake of yours.',
      risk: 'Today: no practical risk is known. In the future: a sufficiently powerful quantum computer could calculate the private key from that public key. Because the key is visible for as long as the funds stay there, the exposure is long-lasting.',
      actions: [
        'Nothing urgent to do. Taproot remains a valid choice today.',
        'If these are long-term savings and you want to reduce this exposure, you can keep them on a never-used native SegWit address (bc1q…), where the key stays hidden until you spend.',
        'Follow the proposals for quantum-resistant addresses (for example BIP-360, still a draft): when Bitcoin adopts one, moving there will be the long-term solution.',
      ],
    },
    KEY_REVEALED_BY_REUSE: {
      found: 'This address has already been used to spend. That spend published its public key on the blockchain, and the funds still on the address are protected by that same key. This happens when an address is reused: it received funds again after spending, or only part of its funds were spent.',
      risk: 'Today: no practical risk is known. In the future: a sufficiently powerful quantum computer could calculate the private key from the public key already published, and spend the funds that remain here. The key is permanently visible, so an attacker would have all the time they need.',
      actions: [
        'Stop receiving on this address: give out a new address for every payment (modern wallets do it automatically).',
        'When you decide, move the remaining funds to a new, never-used address of your wallet, in a single transaction. There is no rush: use a wallet you know and check the destination address on the device.',
        'From then on, when you spend from an address, spend everything it holds and do not reuse it.',
      ],
    },
    SCRIPT_KEYS_REVEALED: {
      found: 'This address is controlled by a script (typically a multi-signature). A previous spend published that script, including the public keys of the signers. The funds still here are protected by those same keys.',
      risk: 'Today: no practical risk is known. In the future: a sufficiently powerful quantum computer could calculate the private keys from the published public keys. For a multi-signature it would need as many keys as the required signatures, but all of them are visible.',
      actions: [
        'Stop receiving on this address.',
        'When you decide, move the remaining funds to a new, never-used address of the same wallet; for a multi-signature, coordinate with the other signers.',
        'Avoid reusing addresses in the future, so that keys stay hidden until each spend.',
      ],
    },
    TEMPORARY: {
      found: 'A transaction spending from this address is waiting for confirmation. It has published the public key, but it is not yet in a block.',
      risk: 'This is the normal, unavoidable moment in which every Bitcoin payment shows its key. The window lasts until confirmation (usually minutes to hours). It is not a sign of an attack.',
      actions: [
        'Wait for the confirmation and run the analysis again.',
        'If funds remain on this address after confirmation, they will be covered by an already published key: move them to a new address and do not reuse this one.',
      ],
    },
    HASH_ONLY: {
      found: 'For these funds the blockchain shows only a hash (a fingerprint) of the public key, not the key itself. We found no transaction that published it.',
      risk: 'This is the least exposed situation: a quantum computer cannot work back from the hash to the key. The key will become visible only when you spend, for the short time before confirmation. Note: this is "not found in the analyzed data", not an absolute guarantee, and the same key might have been used elsewhere.',
      actions: [
        'Keep it this way: do not reuse the address.',
        'When you spend from this address, spend everything it holds in the same transaction, and send any change to a new address (wallets do this automatically).',
        'Do not receive new funds here after you have spent from it.',
      ],
    },
    SCRIPT_HIDDEN: {
      found: 'These funds are locked by the hash of a script that has never been published. From public data we cannot see what the script contains, nor which keys.',
      risk: 'As long as the script stays hidden, its keys are not readable on the blockchain. We cannot confirm it, because we cannot see inside: that is why the result is "not determinable".',
      actions: [
        'If the wallet is yours, the wallet software knows the script type: check it there.',
        'Do not reuse the address: after the first spend, the script and its keys become public.',
      ],
    },
    UNDETERMINED: {
      found: 'For at least one of these outputs the public data is not enough, or the script is of a type that this version does not classify.',
      risk: 'We cannot say whether a public key is visible. We prefer to say so than to give you a wrong answer.',
      actions: [
        'Try again later if the cause is an incomplete history.',
        'Check the address type in your wallet software.',
        'If you think the classification is wrong, report it on the project page (public data only).',
      ],
    },
    EMPTY_KEY_PUBLIC: {
      found: 'This address holds no funds right now, but its public key (or keys) has already been published on the blockchain by a past spend or by its format.',
      risk: 'Nothing is at risk now, because there is nothing here. But any funds sent to this address in the future would be covered by an already visible key from the first moment.',
      actions: ['Do not use this address to receive again: ask your wallet for a new one.'],
    },
    EMPTY_KEY_HIDDEN: {
      found: 'This address holds no funds right now, and we found no transaction that published its public key.',
      risk: 'Nothing is at risk now.',
      actions: ['If you receive funds here, remember: when you spend, spend everything and do not reuse the address.'],
    },
    EMPTY_UNKNOWN: {
      found: 'This address holds no funds right now, and from public data we cannot tell whether its keys are visible.',
      risk: 'Nothing is at risk now.',
      actions: ['For new payments, use a fresh address from your wallet.'],
    },
  } satisfies Record<ExplainKey, { found: string; risk: string; actions: string[] }>,
  where: {
    title: 'Where the analysis was done, and your privacy',
    done: 'The analysis was calculated on your device, inside your browser. The blockchain data was requested from: {source}.',
    seenTitle: 'What {source} was able to see',
    seen: [
      'Your IP address (your internet connection), like any website you visit.',
      'Which address you asked about (in the form of a hash of its script, which is equivalent to the address).',
      'Day and time of the request.',
    ],
    risk: 'With this information that service could link the address to your connection, and so guess that the address is yours or interests you. We do not know whether or for how long it keeps this data: its own privacy policy applies.',
    notSeenTitle: 'What nobody received',
    notSeen: [
      'BTC Quantum Check has no server of its own in this version: we receive nothing and store nothing.',
      'No seed phrase or private key: the app never asks for them.',
      'The result and the PDF/JSON reports stay on your device.',
    ],
    protectTitle: 'How to reduce this exposure',
    protect: [
      'Use a VPN or the Tor Browser, so the service sees a different IP address and not yours.',
      'Do not check all your addresses one after another from the same connection: the service could link them to each other.',
      'Coming next: you will be able to connect your own Bitcoin node, or use the project\'s node, so that no third party sees your requests.',
    ],
  },
  summary: {
    PERSISTENT_EXPOSURE_DETECTED: 'Persistent exposure detected',
    TEMPORARY_EXPOSURE_OBSERVED: 'Temporary exposure observed',
    PARTIAL_ANALYSIS: 'Partial analysis / not determinable',
    EXPOSURE_NOT_DETECTED: 'Exposure not detected in the analyzed data',
    NO_UTXOS: 'No unspent outputs',
  } satisfies Record<SummaryLabel, string>,
  summaryHelp: {
    PERSISTENT_EXPOSURE_DETECTED: 'At least one UTXO is locked by a public key that anyone can read on-chain. This does NOT mean the funds are at risk today.',
    TEMPORARY_EXPOSURE_OBSERVED: 'A public key appeared in an unconfirmed transaction. This is a temporary observation, not evidence of an attack.',
    PARTIAL_ANALYSIS: 'For some outputs the public data is not enough to decide. We prefer "unknown" to a wrong answer.',
    EXPOSURE_NOT_DETECTED: 'No public key was found for these outputs in the analyzed data. This is not an absolute guarantee.',
    NO_UTXOS: 'There is nothing to classify right now. See below whether the key of this address is already public: new funds sent here would inherit that exposure.',
  } satisfies Record<SummaryLabel, string>,
  scriptExposure: {
    KEY_PUBLIC: 'The public key (or keys) controlling this address is already visible on-chain. Any funds sent here are exposed from the moment they arrive.',
    KEY_PUBLIC_UNCONFIRMED: 'A public key for this address was seen only in an unconfirmed transaction.',
    NOT_REVEALED: 'The public key of this address has not been revealed in the analyzed data.',
    UNKNOWN: 'It is not possible to tell from public data whether the keys behind this address are visible.',
  } satisfies Record<ScriptExposure, string>,
  states: {
    PUBLIC_KEY_IN_OUTPUT: 'Public key in the output',
    PUBLIC_KEY_PREVIOUSLY_REVEALED: 'Public key already revealed',
    HASH_ONLY_NOT_YET_REVEALED: 'Hash only, key not revealed',
    SCRIPT_REVEALED_KEYS: 'Revealed script contains keys',
    TEMPORARY_MEMPOOL_EXPOSURE: 'Temporary (mempool) exposure',
    UNKNOWN_OR_PARTIAL: 'Unknown / partial',
  } satisfies Record<ExposureState, string>,
  reasons: {
    P2PK_KEY_IN_SCRIPT: 'Pay-to-Public-Key: the full public key is written in the output script itself.',
    P2TR_OUTPUT_KEY: 'Taproot: the output contains a (tweaked) x-only public key, public from creation.',
    BARE_MULTISIG_KEYS_IN_SCRIPT: 'Bare multisig: all public keys are written in the output script.',
    KEY_REVEALED_IN_SPEND: 'Another output of this same address was spent; that spend published the public key (we re-hashed it and it matches the address).',
    SCRIPT_WITH_KEYS_REVEALED_IN_SPEND: 'A previous spend from this address revealed its script, which contains public keys (hash verified).',
    KEY_REVEALED_IN_UNCONFIRMED_SPEND: 'The key appeared in a spend that is still unconfirmed (mempool).',
    NO_REVELATION_FOUND: 'The output only commits to a hash of the key, and no spend revealing the key was found.',
    SCRIPT_NOT_REVEALED: 'The output commits to a hash of a script that has never been revealed, so its content (and keys) cannot be known.',
    SCRIPT_REVEALED_NO_KEYS: 'The revealed script contains no recognizable public key; it is not classified automatically.',
    HISTORY_INCOMPLETE: 'The address history could not be fully loaded, so absence of a revelation cannot be concluded.',
    UNSUPPORTED_WITNESS_VERSION: 'Unknown SegWit version: not supported by this version of the rules.',
    ANCHOR_OUTPUT: 'Pay-to-Anchor: a keyless output used for fee bumping. Not a key-based output.',
    NONSTANDARD_SCRIPT: 'Non-standard script: not classified automatically.',
  } satisfies Record<ReasonCode, string>,
  limitations: {
    SINGLE_SCRIPT_ONLY: 'Only this single address/script was analyzed. A wallet usually has many addresses.',
    HISTORY_INCOMPLETE: 'History truncated (very active address): results marked partial where it matters.',
    CROSS_TYPE_KEY_REUSE_NOT_CHECKED: 'The same key could also be used by other address types (e.g. 1… and bc1q…) and revealed there. That cross-check is planned.',
    MEMPOOL_SNAPSHOT_ONLY: 'Unconfirmed transactions are a snapshot at analysis time.',
    PROVIDER_TRUSTED: 'Data comes from a public provider and is not yet independently verified against a full node.',
    TAPROOT_INTERNAL_KEY_NOT_LINKED: 'Taproot internal keys are reported only when a script-path spend reveals them.',
  } satisfies Record<LimitationCode, string>,
  scriptTypes: {
    p2pk: 'P2PK (pay-to-public-key)',
    p2pkh: 'P2PKH (legacy, 1…)',
    p2sh: 'P2SH (script hash, 3…)',
    p2wpkh: 'P2WPKH (native SegWit, bc1q…)',
    p2wsh: 'P2WSH (SegWit script hash, bc1q…)',
    p2tr: 'P2TR (Taproot, bc1p…)',
    p2a: 'P2A (anchor)',
    bare_multisig: 'Bare multisig',
    witness_unknown: 'Unknown SegWit version',
    op_return: 'OP_RETURN (data)',
    nonstandard: 'Non-standard',
  } satisfies Record<ScriptType, string>,
  evidenceKinds: {
    OUTPUT_SCRIPT_KEY: 'Key written in the output script',
    SPEND_REVEALED_KEY: 'Key revealed by a spend',
    SPEND_REVEALED_SCRIPT: 'Script revealed by a spend',
    TAPROOT_SCRIPT_PATH: 'Taproot script-path spend (internal key + leaf keys)',
    TAPROOT_KEY_PATH: 'Taproot key-path spend (no new key revealed)',
  },
  methodology: {
    title: 'Methodology',
    intro:
      'Each unspent output is classified on its own, from the actual script bytes (not the address prefix). Every classification links to the on-chain evidence. When a key or script is found in a spend, we recompute its hash and accept it only if it matches the address.',
    matrixTitle: 'Classification matrix',
    colType: 'Script type',
    colRule: 'Rule',
    rows: [
      ['P2PK', 'Key in output → Public key in the output.'],
      ['P2TR', 'Output key in output → Public key in the output. Script-path spends also list internal and leaf keys.'],
      ['P2PKH / P2WPKH', 'Confirmed spend from the same address revealed the key → Already revealed. Only in mempool → Temporary. None found (full history) → Hash only. Incomplete history → Unknown.'],
      ['P2SH / P2WSH', 'Revealed script with keys → Revealed script contains keys. Nested P2SH-P2WPKH key → Already revealed. Never spent → Unknown (script not revealed).'],
      ['Others', 'Unknown SegWit versions, anchors, non-standard → Unknown / partial.'],
    ],
    neverTitle: 'What this tool never claims',
    never: [
      'That a wallet is "safe", "immune" or "compromised".',
      'That a private key has been recovered.',
      'A date for practical quantum attacks.',
    ],
  },
  privacy: {
    title: 'Privacy',
    points: [
      'No account, no cookies, no analytics, no ads.',
      'This site is static: there is no server of ours that receives your address.',
      'To analyze, your browser contacts the data provider shown in the result (currently mempool.space) directly. That provider sees your IP address and the script you query. Use Tor or a VPN if that matters to you.',
      'Nothing you type is stored. Reloading the page clears everything. Only your language choice is remembered locally.',
      'We never ask for seed phrases, private keys or passwords. If the input looks like a secret, it is refused and not sent anywhere.',
      'The PDF and JSON reports are generated in your browser and contain only public data.',
    ],
  },
  donate: {
    title: 'Support BTC Quantum Check',
    intro: 'BTC Quantum Check is free and open source for the community. Donations are voluntary and fund development, maintenance, infrastructure, security, documentation and translations.',
    beneficiary: 'Beneficiary',
    onchain: 'Bitcoin on-chain',
    lightning: 'Lightning',
    copy: 'Copy',
    copied: 'Copied',
    warning: 'Bitcoin payments are normally irreversible. Verify the network and the address (on your device screen too) before sending.',
    noTax: 'No specific tax treatment is claimed for donations.',
  },
  guide: {
    title: 'Short guide',
    updated: 'Last technical check: 2026-12-05.',
    sections: [
      {
        h: 'Address, transaction, UTXO',
        p: 'A Bitcoin address is a public identifier you can receive funds on. Each payment creates an "output"; while it is not spent it is called a UTXO. A wallet is software that manages many addresses and their keys: one address is not the whole wallet.',
      },
      {
        h: 'Private key and public key',
        p: 'The private key authorizes spending and must stay secret. The public key lets anyone verify signatures. Most addresses are a hash of the public key, not the key itself: the key becomes public when you spend.',
      },
      {
        h: 'What changes with quantum computers',
        p: "In theory, a large and reliable quantum computer running Shor's algorithm could derive a private key from a public key on the elliptic curve Bitcoin uses. Such a machine does not exist today and nobody can give a date. That is why this tool talks about exposure, not danger.",
      },
      {
        h: 'Why some outputs expose the key earlier',
        p: 'P2PK and Taproot (bc1p…) put a public key directly in the output. P2PKH (1…) and P2WPKH (bc1q…) only publish a hash until you spend; but if you reuse the address, the key revealed by the first spend also covers the coins that remain. P2SH (3…) and P2WSH depend on the script behind the hash.',
      },
      {
        h: 'Reading the result',
        p: '"Persistent exposure" means the key is readable on-chain, not that anything was stolen. "Not detected" means not found in the analyzed data, not a guarantee. "Unknown" means public data is not enough to decide.',
      },
      {
        h: 'Good practices',
        p: 'Do not reuse addresses. Never share seed phrases or private keys. Check sources and warnings. Do not move funds because of an unverified alarm.',
      },
    ],
    glossaryTitle: 'Glossary',
    glossary: [
      ['UTXO', 'Unspent transaction output: a "coin" you can spend.'],
      ['Script', 'Small program in each output that says how it can be spent.'],
      ['Taproot', 'Upgrade activated in 2021 (BIP 341/342); its outputs contain a public key.'],
      ['Mempool', 'Waiting area for transactions not yet in a block.'],
      ['xpub', 'Extended public key: reveals all addresses of a wallet branch (privacy-sensitive, cannot spend).'],
      ['Post-quantum', 'Cryptography designed to resist quantum computers.'],
    ],
    sourcesTitle: 'Primary sources',
  },
  footer: { license: 'MIT licensed, open source.', disclaimer: 'Educational tool. Not financial advice. No guarantee of security.' },
};

export type Dict = typeof en;
