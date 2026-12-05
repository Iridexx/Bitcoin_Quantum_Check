# BTC Quantum Check — Piano di progetto v0.4

> **Stato:** MVP (release 0.1) implementato in questo repository.
> **Data:** 5 dicembre 2026.
> v0.4: piano rivisto punto per punto con il titolare il 5 dicembre 2026 (PDF nell'MVP, nodo a casa dietro Cloudflare Tunnel, regola sull'xpub, "usa il mio server").
> Questa versione aggiunge in testa: decisioni prese (§A), punti deboli corretti (§B), architettura effettiva (§C) e il **piano dettagliato delle release successive** (§D).
> La specifica originale v0.2 resta integrale in fondo (Parte II) come riferimento: dove le due parti divergono, vale la Parte I.

---

# Parte I — Decisioni e roadmap operativa

## A. Decisioni prese (risolvono §16 della specifica)

| # | Tema | Decisione | ADR |
|---|------|-----------|-----|
| D1 | Sorgente dati | Beta: app **solo browser** che chiama l'API pubblica **mempool.space (Esplora)**. Tutto passa da un'interfaccia `ChainDataSource`. Dalla 0.2 l'utente può collegare **un proprio server**; dalla 0.3 la sorgente predefinita è il **nodo Bitcoin del progetto, ospitato a casa del titolare** dietro **Cloudflare Tunnel** (IP di casa nascosto), con ripiego su mempool.space. | [0002](adr/0002-data-source-adapter.md) |
| D2 | Stack | TypeScript, Vite + React. Motore in `src/core`: TS puro, senza DOM e senza API Node, riutilizzabile su backend. `bitcoinjs-lib` 7 per il parsing; nessuna primitiva crittografica scritta a mano. | [0001](adr/0001-stack.md) |
| D3 | Workflow | Repository pubblico `Iridexx/Bitcoin_Quantum_Check`, branch + Pull Request, CI GitHub Actions (typecheck, test, build). | — |
| D4 | Perimetro MVP | Indirizzo singolo (o chiave pubblica per P2PK), stati per UTXO con evidenze txid/vin/vout, IT/EN, export **PDF e JSON**, guida breve. | — |
| D9 | xpub / descriptor | Analisi attiva **solo** tramite nodo del progetto o server dell'utente, mai tramite terzi; dichiarato nell'app. Lista di indirizzi incollati consentita anche con mempool.space, con avviso. | — |
| D10 | Accesso al nodo | Pubblico: solo Cloudflare Tunnel (anche per le prove). Amministrazione: solo Tailscale. | — |
| D5 | Licenza | MIT. | — |
| D6 | Hosting | Cloudflare Pages (gratuito) all'inizio; passaggio al VPS del titolare dietro Cloudflare nella release 1.1, a lavori completati. Dettagli iniziali: Cloudflare Pages con CSP e header di sicurezza in `public/_headers`. Dominio personalizzato più avanti. | [0004](adr/0004-hosting-security-headers.md) |
| D7 | Donazioni | Pagina pronta, legge indirizzo e beneficiario **solo** da variabili d'ambiente del titolare; nascosta finché i dati mancano o non sono validi. Nessun indirizzo inventato. | [docs/DONATIONS.md](DONATIONS.md) |
| D8 | Regole di classificazione | Matrice versionata (`RULES_VERSION`), "meglio parziale che sbagliato". | [0003](adr/0003-classification-rules.md), [matrice](CLASSIFICATION_MATRIX.md) |

Decisioni ancora aperte (non bloccano la beta): dominio definitivo e marchio; testo beneficiario e indirizzi donazioni; cadenza di aggiornamento regole (proposta: revisione a ogni nuovo BIP rilevante + controllo trimestrale); limiti anti-abuso (da definire con la release 0.3); hardware esatto del nodo di casa.

## B. Punti deboli della specifica v0.2 e come sono stati risolti

1. **P2SH/P2WSH mai spesi.** La v0.2 rischiava di trattarli come "solo hash". Lo script dietro l'hash è sconosciuto (potrebbe contenere chiavi, o nessuna): ora sono `UNKNOWN_OR_PARTIAL` con motivo `SCRIPT_NOT_REVEALED`.
2. **Prove crittografiche, non euristiche.** Una chiave/script trovato in una spesa è accettato solo se il suo hash ricalcolato corrisponde all'output (hash160 / sha256). Se non corrisponde, nessuna classificazione.
3. **Classificazione per script, non per prefisso.** L'input è convertito in `scriptPubKey` e classificato sui byte (template di Bitcoin Core).
4. **Cronologia incompleta.** Se il provider tronca la cronologia, l'assenza di rivelazione non è più "solo hash" ma `UNKNOWN_OR_PARTIAL / HISTORY_INCOMPLETE`.
5. **Query per scripthash.** Si interroga il provider con l'hash dello script, quindi funziona anche per P2PK (che non ha indirizzo) inserendo la chiave pubblica.
6. **Riuso della chiave tra tipi diversi** (stessa chiave in 1…, bc1q…, 3… annidato, P2PK): dichiarato come limite esplicito nel report; implementazione pianificata (release 0.3).
7. **BIP-360 (P2MR).** Verificato il 2026-12-05: stato **Draft** (v0.12.1), SegWit v2. Gli indirizzi `bc1z…` sono riconosciuti solo come "candidato P2MR", classificati `UNKNOWN_OR_PARTIAL`, senza assumere che sia attivo.
8. **Fixture reali subito.** 13 transazioni mainnet reali in `tests/fixtures/mainnet`, ognuna verificata contro il proprio txid (doppio SHA-256) dalla suite di test.
9. **Privacy.** Nessun log/console, nessuna analytics (verificato da test), nessun indirizzo nell'URL o nel nome del file esportato, `Referrer-Policy: no-referrer`, segreti rifiutati in input senza mostrarli.
10. **PDF nell'MVP.** Incluso, come da specifica: generato nel browser, stessi contenuti del JSON.

## C. Architettura effettiva

```text
src/
  core/                 # TS puro: nessun DOM, nessuna API Node (tsconfig.core.json lo impone)
    model.ts            # tipi, stati, versioni regole/schema
    input/              # validazione input, rifiuto segreti, rete
    bitcoin/            # classificazione script, chiavi, hash (via bitcoinjs-lib)
    engine/             # analyze() = I/O via adapter + evaluate() pura e deterministica
    datasource/         # ChainDataSource: esplora.ts (beta), rawTx.ts (fixture, base per Bitcoin Core)
    report/             # export JSON
  pdf/                  # export PDF (jsPDF, caricato solo al clic)
  i18n/                 # dizionari IT/EN tipizzati (una chiave mancante = errore di compilazione)
  config/               # URL provider, repo, donazioni (solo da env)
  ui/                   # React: pagine Analizza, Guida, Metodologia, Privacy, Sostieni
tests/                  # vitest: fixture mainnet, casi sintetici, adapter, integrità/privacy
public/_headers         # CSP e header di sicurezza Cloudflare Pages
```

## D. Piano delle release (ordine approvato dal titolare il 5 dicembre 2026)

Ogni release: branch dedicato, PR con test, aggiornamento di `CLASSIFICATION_MATRIX.md` e `RULES_VERSION` se cambia la semantica, voce in `CHANGELOG.md`.

**Regola di privacy che attraversa tutto il piano:** l'analisi da **xpub (chiave pubblica estesa) o descriptor** non passa mai da servizi di terzi. È attiva solo tramite (a) il nodo Bitcoin del progetto oppure (b) un server collegato dall'utente. L'app lo dichiara in chiaro (pagina principale e messaggio quando si incolla un xpub).

| Release | Contenuto | Sorgente dati |
|---|---|---|
| 0.1 | MVP indirizzo singolo, IT/EN, report JSON **e PDF**, guida breve | mempool.space |
| 0.2 | Beta pubblica + impostazione "usa il mio server" | mempool.space o server dell'utente |
| 0.3 | **Nodo Bitcoin del progetto, a casa del titolare**, dietro Cloudflare Tunnel | nodo proprio, ripiego su mempool.space |
| 0.4 | Stessa chiave pubblica su tipi di indirizzo diversi | come 0.3 |
| 0.5 | Lista di più indirizzi incollati | come 0.3 |
| 0.6 | Analisi da xpub / descriptor | solo nodo proprio o server dell'utente |
| 0.7 | Guida educativa completa | — |
| 0.8 | Esposizione temporanea (mempool) | come 0.3 |
| 1.0 | Governance e audit | — |
| 1.1 | Sito spostato sul VPS del titolare, dietro Cloudflare | — |

### Release 0.1 — MVP indirizzo singolo (PR 1)
- Validazione input (mainnet, bech32/bech32m, base58), rifiuto di seed/WIF/xprv; xpub e descriptor non accettati, con spiegazione della regola di privacy, e campo svuotato.
- Adapter Esplora (mempool.space) con paginazione, retry su 429, validazione rigorosa delle risposte.
- Motore: P2PK, P2PKH, P2SH (anche P2SH-P2WPKH/P2WSH), P2WPKH, P2WSH, P2TR (key/script path), multisig nudo, P2A, versioni SegWit sconosciute, non standard.
- UI IT/EN, evidenze per UTXO con link explorer, limiti, raccomandazioni, guida breve, metodologia, privacy, donazioni da config.
- **Spiegazione per l'utente** in ogni risultato (pagina e PDF): cosa abbiamo trovato, qual è il rischio, cosa puoi fare, specifica per ogni caso (riuso indirizzo, Taproot, P2PK, multi-firma, solo hash, script nascosto, mempool, indirizzo vuoto). Mai verdetti assoluti, mai consulenza finanziaria.
- **Riquadro "Dove è stata fatta l'analisi e la tua privacy"** in ogni risultato (pagina e PDF): quale servizio ha fornito i dati, cosa ha potuto vedere (IP, indirizzo richiesto, ora), cosa non ha ricevuto nessuno, come proteggersi (VPN/Tor, non controllare più indirizzi di fila, nodo proprio in arrivo). Il testo usa il nome della sorgente realmente usata, quindi resta corretto con "usa il mio server" e con il nodo del progetto (testi dedicati da aggiungere in 0.2 e 0.3).
- **Report PDF e JSON** generati nel browser (PDF con jsPDF 4, caricato solo al clic; stessi contenuti del JSON, nome file senza indirizzo).
- **Criteri di accettazione:** 53 test verdi; fixture reali verificate per txid; build statica; nessun `console.*`/analytics nel codice; PDF IT/EN contenente riepilogo, indirizzo, txid di prova e versione regole.

### Release 0.2 — Beta pubblica + "usa il mio server"
**Lavorazioni**
1. Deploy su Cloudflare Pages collegato al repo (build `npm run build`, output `dist`), anteprima per ogni PR. Prima verifica contro l'API mempool.space dal vivo.
2. **Impostazione "usa il mio server":** l'utente inserisce l'URL di un proprio server compatibile Esplora (mempool o electrs self-hosted, anche su Umbrel/Start9 e simili). L'URL è salvato solo in locale nel browser; test di connessione; indicazione chiara di quale sorgente è in uso. Richiede di allargare `connect-src` della CSP a `https:` (compromesso documentato in ADR) e che il server dell'utente abiliti CORS.
3. Fixture mainnet reali per i casi oggi sintetici: P2SH multisig legacy, multisig nudo, P2SH-P2WSH, script non standard.
4. Test end-to-end Playwright (mock Esplora locale) in CI: analisi, cambio lingua, rifiuto segreti e xpub, export JSON e PDF.
5. Revisione accessibilità (contrasto, tastiera, screen reader) e mobile; pulsante "riprova".
6. `SECURITY.md` con contatto del titolare; issue template per falsi positivi/negativi.
**Dipendenze:** account Cloudflare del titolare.
**Accettazione:** URL pubblico funzionante; CSP senza violazioni; E2E verdi; analisi identica tra mempool.space e un server Esplora proprio di prova; Lighthouse accessibilità ≥ 95.

### Release 0.3 — Nodo Bitcoin del progetto, a casa del titolare
Obiettivo: usare hardware già disponibile invece di un VPS grande, senza mai esporre l'IP di casa.
**Vincoli noti:** connessione Starlink residenziale (CGNAT: nessuna connessione in ingresso, quindi niente port forwarding); il nodo deve aprire lui un collegamento in uscita.
**Lavorazioni**
1. **Hardware:** mini PC sempre acceso, SSD da 2 TB (dimensioni di blockchain e indice da verificare al momento dell'installazione), gruppo di continuità consigliato. Verificare che il contratto Starlink non abbia limiti di traffico per la prima sincronizzazione (alcune centinaia di GB).
2. **Software:** Bitcoin Core (nodo completo, `txindex`) + indice per script con API Esplora (electrs o mempool self-hosted). Documentare versioni e indicizzazione installata. Nessun wallet sul nodo.
3. **Esposizione:** **Cloudflare Tunnel** fin dall'inizio, anche per le prove (decisione del titolare; Tailscale Funnel scartato). Il nodo risponde su un sottodominio del progetto; l'IP di casa non compare mai. Esposta solo l'API Esplora in sola lettura; RPC di Bitcoin Core e SSH mai pubblici.
4. **Amministrazione:** accesso del titolare al nodo solo via **Tailscale** (rete privata).
5. **Protezione abusi su Cloudflare:** limite di richieste per IP, cache dei dati confermati, blocco dei percorsi non usati dall'app. Nessun log di indirizzi o IP conservato da noi (policy scritta). Questo sostituisce la vecchia tappa "backend proprio + provider".
6. **App:** sorgente predefinita = nodo del progetto; **ripiego automatico su mempool.space** se casa è offline (corrente, maltempo, Starlink), con avviso all'utente; in ripiego l'analisi da xpub è disattivata. Pagina/indicatore di stato del nodo.
7. **Verifica indipendente:** confronto a campione tra nodo proprio e provider pubblico; il limite `PROVIDER_TRUSTED` scompare dal report quando i dati vengono dal nodo.
8. **Limite da dichiarare nella pagina Privacy:** Cloudflare termina la connessione e può vedere il traffico in transito.
**Dipendenze:** 0.2; hardware e account Cloudflare del titolare; dominio del progetto su Cloudflare.
**Accettazione:** fixture e un campione di indirizzi reali danno risultati identici tra nodo e mempool.space; scansione esterna conferma che l'IP di casa non è raggiungibile né rivelato; prova di spegnimento del nodo → l'app passa al ripiego e lo comunica.

### Release 0.4 — Riuso della chiave tra tipi di indirizzo
**Lavorazioni**
1. Quando una chiave è nota (P2PK, rivelata in una spesa, o inserita), derivare gli script "fratelli": P2PK, P2PKH, P2WPKH, P2SH-P2WPKH (solo chiavi compresse per SegWit).
2. Interrogare anche questi script e collegare le rivelazioni: un UTXO P2WPKH la cui chiave è stata rivelata spendendo da 1… diventa `PUBLIC_KEY_PREVIOUSLY_REVEALED` con evidenza sull'altro indirizzo.
3. Per P2TR: confronto opzionale della internal key rivelata con altre chiavi note (solo informativo).
4. Nuovo `ReasonCode` `KEY_REVEALED_VIA_OTHER_SCRIPT`, bump `RULES_VERSION`.
**Dipendenze:** 0.1. **Accettazione:** fixture reale con stessa chiave usata su 1… e bc1q…; il limite `CROSS_TYPE_KEY_REUSE_NOT_CHECKED` sparisce quando il controllo è eseguito.

### Release 0.5 — Lista di più indirizzi incollati
**Lavorazioni**
1. Input multilinea (max N indirizzi, es. 50), deduplicazione, validazione per riga.
2. Coda richieste con concorrenza limitata, progressi e annullamento.
3. Report aggregato: totali per stato, valore esposto, tabella per indirizzo + dettaglio. Export JSON, PDF e CSV.
4. Avviso privacy quando la sorgente è mempool.space (ripiego): quel servizio vede gli indirizzi richiesti insieme. Decisione del titolare: la lista è consentita anche così, con avviso.
**Dipendenze:** 0.1 (0.4 consigliata). **Accettazione:** lista di 20 indirizzi fixture analizzata senza errori di rate limit; aggregati coerenti con i singoli.

### Release 0.6 — Analisi da xpub e descriptor
**Lavorazioni**
1. Parsing descriptor (`pkh`, `wpkh`, `sh(wpkh)`, `tr`, `multi/sortedmulti` in `wsh`/`sh`) con verifica checksum; xpub/ypub/zpub e varianti mappati ai descriptor corrispondenti.
2. Derivazione BIP32 **nel browser** con libreria mantenuta (da scegliere e verificare: es. `@scure/bip32`); l'xpub non lascia mai il dispositivo, alla sorgente arrivano solo scripthash.
3. **Attivazione condizionata:** funzione attiva solo se la sorgente è il nodo del progetto o un server dell'utente; con mempool.space (ripiego) resta visibile ma disattivata, con spiegazione.
4. Gap limit e range configurabili (default 20, catena esterna e change); spiegazione che un risultato vuoto non prova l'assenza di altri fondi.
5. Riuso del report aggregato della 0.5.
**Dipendenze:** 0.3 e 0.5. **Accettazione:** vettori di test BIP32/BIP84/BIP86 ufficiali; test automatico che nessuna richiesta di rete contiene l'xpub; test che con sorgente di terzi la funzione è bloccata.

### Release 0.7 — Guida educativa completa
- Guida completa (capitoli 1–7 della Parte II §17) con approfondimenti facoltativi, esempi fittizi, fonti con data dell'ultimo controllo, glossario completo, FAQ. Testi rivisti dal titolare.

### Release 0.8 — Esposizione temporanea (mempool)
**Lavorazioni**
1. Monitoraggio opzionale (attivato dall'utente) delle transazioni non confermate che spendono dagli script analizzati.
2. Stato `TEMPORARY_MEMPOOL_EXPOSURE` con ora di prima osservazione e passaggio automatico a stato persistente alla conferma.
3. Testi chiari: osservazione temporanea, non prova di attacco.
**Dipendenze:** 0.3. **Accettazione:** test con transazione non confermata simulata e transizione alla conferma.

### Release 1.0 — Governance e audit
- Processo di review per modifiche alle regole (due revisori), release versionate e firmate, `CHANGELOG.md`, audit indipendente prima di promuovere lo strumento come riferimento.

### Release 1.1 — Sito sul VPS del titolare, dietro Cloudflare
Decisione del titolare (5 dicembre 2026): si parte con Cloudflare Pages perché è più veloce; **dopo aver completato tutte le release precedenti** il sito passa sul VPS del titolare, sempre dietro Cloudflare.
**Lavorazioni**
1. Server web sul VPS che serve la build statica (`dist/`), con gli stessi header di sicurezza di `public/_headers` riportati nella configurazione del server.
2. Cloudflare davanti al VPS (proxy o Tunnel): l'IP del VPS non deve essere pubblico; il firewall accetta traffico web solo da Cloudflare.
3. Isolamento dagli altri servizi già presenti sul VPS (utente dedicato o container, nessun accesso ai loro dati).
4. Deploy automatico da GitHub (build in CI, copia dei file), con possibilità di tornare a Cloudflare Pages in pochi minuti.
**Dipendenze:** release 1.0. **Accettazione:** stessi header e stessi test E2E di Cloudflare Pages; scansione esterna conferma che l'IP del VPS non è esposto; prova di ritorno a Pages riuscita.

### Backlog (non pianificato)
- Testnet4/signet; dashboard aggregata anonima opt-in; script complessi (miniscript); secondo nodo o VPS di riserva se il nodo di casa non garantisce continuità; aggiornamento regole quando un BIP post-quantum avanzerà di stato.

---

# Parte II — Specifica originale v0.2 (integrale)

# BTC Quantum Check

## Piano di progetto e specifica tecnica --- versione 0.1

**Nome progetto:** BTC Quantum Check\
**Destinatari:** community Bitcoin\
**Distribuzione prevista:** gratuita, open source\
**Lingue:** italiano (IT) e inglese (EN)\
**Ambito:** analisi di singoli indirizzi Bitcoin e analisi estesa di
wallet\
**Stato:** documento di pianificazione da usare come brief per un'AI
sviluppatrice\
**Data:** 5 dicembre 2026\
**Ambiente di sviluppo scelto:** PC Windows, Claude Code come agente
sviluppatore, PyCharm come IDE di supporto, account GitHub già
disponibile

------------------------------------------------------------------------

## 1. Visione e obiettivo

BTC Quantum Check è un'applicazione web open source che aiuta gli utenti
Bitcoin a comprendere quali informazioni crittografiche sono
pubblicamente visibili sulla blockchain e quali UTXO potrebbero essere
esposti a un futuro attacco quantistico contro la crittografia a curve
ellittiche.

L'app non deve promettere di prevedere quando sarà disponibile un
computer quantistico crittograficamente rilevante e non deve dichiarare
che un wallet è "sicuro" o "compromesso" in senso assoluto. Deve fornire
un'analisi tecnica verificabile, spiegata in modo comprensibile, con
limiti e ipotesi espliciti.

### Obiettivi principali

1.  Analizzare un singolo indirizzo Bitcoin pubblico.
2.  Analizzare, in una modalità avanzata, un insieme di indirizzi/UTXO
    appartenenti a un wallet.
3.  Identificare script type, chiavi pubbliche o commitment pubblici
    visibili on-chain.
4.  Distinguere esposizione persistente (long-exposure) da esposizione
    durante la propagazione/conferma di una transazione
    (short-exposure).
5.  Identificare gli UTXO correnti e classificare la loro esposizione
    secondo regole documentate.
6.  Spiegare i risultati in italiano e inglese.
7.  Fornire raccomandazioni prudenti, senza firmare o trasmettere
    transazioni.
8.  Consentire alla community di verificare il codice, le regole e i
    risultati.

### Non-obiettivi

-   Non custodire BTC e non collegarsi per firmare transazioni.
-   Non chiedere mai seed phrase, private key, password o file di
    backup.
-   Non recuperare o indovinare chiavi private.
-   Non effettuare test di penetrazione, attacchi o scansioni di chiavi.
-   Non stimare una data certa per l'arrivo di computer quantistici
    capaci di rompere secp256k1.
-   Non dichiarare che ogni indirizzo con chiave pubblica visibile sia
    immediatamente compromesso.
-   Non inferire con certezza la proprietà comune di indirizzi usando
    euristiche di clustering.

------------------------------------------------------------------------

## 2. Principi fondamentali e accuratezza tecnica

### 2.1 Cosa significa "esposizione"

Bitcoin usa firme digitali basate su curve ellittiche (ECDSA e, per
Taproot, Schnorr su secp256k1). Un computer quantistico sufficientemente
potente e corretto potrebbe, in teoria, usare l'algoritmo di Shor per
ricavare una chiave privata dalla corrispondente chiave pubblica.

La blockchain consente di verificare quali dati sono pubblici. Non
consente invece di stabilire se un attaccante possieda già la capacità
quantistica necessaria.

L'app deve separare chiaramente:

-   **Dato osservato:** chiave pubblica presente in un output o in una
    transazione confermata.
-   **Esposizione persistente:** chiave pubblica disponibile
    pubblicamente per un periodo potenzialmente lungo.
-   **Esposizione temporanea:** chiave resa disponibile durante la
    propagazione di una transazione non ancora confermata.
-   **Rischio teorico:** conseguenza possibile se in futuro esistesse un
    computer quantistico adeguato.
-   **Stato di compromissione:** non determinabile dalla sola analisi
    pubblica; l'app non deve mai affermare che una chiave privata sia
    stata ricavata.

### 2.2 Distinzione essenziale: indirizzo, chiave pubblica, output e wallet

Un indirizzo non è la chiave pubblica e un indirizzo non equivale a un
wallet. Un wallet può controllare molti indirizzi e script. L'analisi di
un singolo indirizzo non permette di descrivere l'intero wallet.

Un indirizzo può essere riutilizzato. In tal caso, una chiave pubblica
rivelata da una precedente spesa può rendere riconoscibili anche output
successivi che bloccano fondi allo stesso hash/chiave.

Per gli output Taproot P2TR, lo scriptPubKey contiene già una chiave
pubblica x-only (output key/tweaked key). Non bisogna confondere tale
chiave con la internal key o con la chiave privata del wallet.

### 2.3 Classificazione iniziale degli script

La classificazione deve essere basata sullo script effettivo, non
soltanto sul prefisso dell'indirizzo. Il prefisso è un indizio utile per
l'interfaccia, ma non basta per script non standard, multisig, script
annidati o casi particolari.

  -----------------------------------------------------------------------
  Tipo                    Forma tipica            Dato pubblico e regola
                                                  di esposizione
  ----------------------- ----------------------- -----------------------
  P2PK                    chiave pubblica nello   Chiave pubblica
                          script                  visibile nell'output
                                                  fin dalla creazione.

  P2PKH                   indirizzo `1...`        L'output contiene un
                                                  hash della chiave. La
                                                  chiave pubblica viene
                                                  normalmente rivelata
                                                  quando quell'output
                                                  viene speso. Il
                                                  riutilizzo dello stesso
                                                  indirizzo può esporre
                                                  UTXO successivi.

  P2SH                    indirizzo `3...`        L'output contiene un
                                                  hash di script. La
                                                  valutazione richiede
                                                  l'analisi del
                                                  redeemScript e degli
                                                  input che lo rivelano.
                                                  Non classificare tutti
                                                  i P2SH allo stesso
                                                  modo.

  P2WPKH                  `bc1q...`               L'output contiene un
                                                  witness program basato
                                                  sull'hash della chiave;
                                                  la chiave pubblica è
                                                  normalmente rivelata
                                                  quando l'output viene
                                                  speso. Il riutilizzo
                                                  può esporre output
                                                  successivi.

  P2WSH                   `bc1q...`               L'output contiene un
                                                  hash dello script.
                                                  Analizzare witness
                                                  script e chiavi
                                                  effettivamente
                                                  presenti, quando
                                                  disponibili.

  P2TR                    `bc1p...`               L'output contiene una
                                                  chiave x-only pubblica
                                                  (output key)
                                                  direttamente nello
                                                  scriptPubKey. La chiave
                                                  è pubblica già dalla
                                                  creazione dell'output.
                                                  Distinguere output key
                                                  e internal key.

  P2MS / multisig         script multisig         Le chiavi pubbliche
                                                  possono essere presenti
                                                  direttamente nello
                                                  script. Analizzare il
                                                  contenuto effettivo.

  P2MR                    proposta `bc1z...`      Non trattare come
                          secondo BIP-360 draft   formato attivo della
                                                  mainnet senza
                                                  verificare stato e
                                                  implementazione.
                                                  Riconoscere solo se la
                                                  rete e il parser lo
                                                  supportano
                                                  esplicitamente.

  Altri / non standard    vari                    Mostrare "non
                                                  classificato" o
                                                  "analisi parziale"; non
                                                  dedurre sicurezza.
  -----------------------------------------------------------------------

**Importante:** il rischio di long-exposure va assegnato a livello di
singolo output/UTXO e basato sui dati dello script e della storia. Non
assegnare una singola etichetta assoluta a tutto il wallet.

### 2.4 Long-exposure e short-exposure

-   **Long-exposure:** la chiave pubblica è disponibile on-chain per un
    periodo prolungato, ad esempio perché è incorporata direttamente
    nell'output (P2PK, P2TR) o perché un output successivo riutilizza un
    indirizzo la cui chiave è già stata rivelata.
-   **Short-exposure:** la chiave viene rivelata quando una transazione
    di spesa è trasmessa e resta non confermata. La finestra temporale
    dipende da propagazione, mempool, fee e conferma; non può essere
    quantificata con certezza dall'app.
-   L'MVP può misurare e riportare in modo affidabile l'esposizione
    persistente confermata. Il monitoraggio mempool/short-exposure è una
    funzione successiva e deve essere etichettata come osservazione
    temporanea, non come prova di attacco.

------------------------------------------------------------------------

## 3. Utenti e casi d'uso

### Utente principiante

Inserisce un indirizzo pubblico e riceve una spiegazione semplice: tipo
di output, se la chiave è visibile, eventuali fondi non spesi associati
e cosa significa il risultato.

### Utente esperto

Vuole analizzare più indirizzi, un descriptor o un wallet in modalità
watch-only, verificare gli UTXO e scaricare un report tecnico.

### Sviluppatore / ricercatore

Vuole controllare regole, sorgenti dati, versioni, test e motivazioni
delle classificazioni.

### Caso d'uso principale

1.  L'utente apre il sito.
2.  Sceglie "Analizza un indirizzo" o "Analisi wallet".
3.  Inserisce un indirizzo pubblico, oppure fornisce un descriptor/xpub
    solo nella modalità avanzata con avviso privacy e preferibilmente
    elaborazione locale.
4.  L'app recupera dati pubblici da un nodo Bitcoin o da un provider
    indicizzato.
5.  Il motore decodifica script, transazioni e UTXO.
6.  Il motore applica regole versionate.
7.  L'interfaccia mostra risultati, spiegazioni, limiti e fonti.
8.  L'utente può esportare un report senza dati segreti.

------------------------------------------------------------------------

## 4. Funzionalità

### 4.1 MVP --- analisi di un singolo indirizzo

Funzioni obbligatorie:

-   Validazione dell'indirizzo e riconoscimento della rete (mainnet,
    testnet, signet/regtest se supportate).
-   Recupero transazioni e UTXO.
-   Identificazione degli output associati all'indirizzo.
-   Decodifica dello scriptPubKey.
-   Identificazione del tipo di script, con livello di confidenza.
-   Ricerca di chiavi pubbliche in output, scriptSig, witness e script
    rivelati.
-   Verifica se la chiave associata è stata rivelata in una spesa
    precedente.
-   Individuazione di output non spesi che riutilizzano un
    identificatore/chiave già esposta.
-   Distinzione tra fondi attualmente non spesi e output già spesi.
-   Report con stato per singolo UTXO.
-   Link alle transazioni e al block explorer usato.
-   Data/ora dell'analisi, altezza del blocco e fonte dati.
-   Messaggi di errore chiari: indirizzo invalido, rete non supportata,
    provider non disponibile, analisi incompleta.

### 4.2 Analisi wallet --- seconda fase

L'analisi completa di wallet è più complessa. Un indirizzo singolo non
consente di enumerare tutti gli indirizzi del wallet.

Modalità da supportare in ordine di priorità:

1.  **Più indirizzi incollati:** l'utente fornisce un elenco di
    indirizzi pubblici.
2.  **Output descriptor watch-only:** importazione di descriptor
    pubblici, con checksum e derivation range configurabili.
3.  **Extended public key (xpub/zpub/ypub e varianti):** solo dopo
    un'attenta progettazione privacy. Deve essere elaborata localmente
    nel browser ove tecnicamente possibile; non deve essere inviata a
    server, log, analytics o provider terzi. L'interfaccia deve spiegare
    che un xpub può rivelare la cronologia e consentire il tracciamento
    di un ramo di indirizzi.
4.  **Wallet connect:** non previsto nell'MVP. Nessun collegamento che
    possa autorizzare firme o spendere fondi.

Per descriptor e xpub, il prodotto deve spiegare che la scansione
richiede gap limit, range e percorsi di derivazione corretti. Un
risultato vuoto non prova che il wallet non abbia altri indirizzi o
fondi.

### 4.3 Report

Il report deve includere:

-   Riepilogo generale.
-   Numero di indirizzi analizzati.
-   Numero e valore degli UTXO correnti, se disponibili.
-   UTXO con chiave pubblica visibile nell'output.
-   UTXO con chiave pubblica rivelata da una spesa precedente o da
    riutilizzo.
-   UTXO per i quali l'esposizione non è determinabile.
-   Script type e motivazione per ogni classificazione.
-   Transazioni di prova con txid e vout.
-   Limiti dell'analisi e data dell'ultimo aggiornamento.
-   Raccomandazioni prudenti e non automatizzate.

Esportazione iniziale: PDF e JSON. Aggiungere CSV in una fase
successiva.

------------------------------------------------------------------------

## 5. Modello di classificazione del rischio

Non usare un unico punteggio opaco. Ogni risultato deve mostrare sia la
condizione osservata sia la motivazione.

### Stati proposti per ogni UTXO

-   **PUBLIC_KEY_IN_OUTPUT:** chiave pubblica direttamente presente
    nello script di output.
-   **PUBLIC_KEY_PREVIOUSLY_REVEALED:** chiave/identificatore
    riconducibile a una chiave già rivelata in una precedente spesa, con
    prova tecnica.
-   **HASH_ONLY_NOT_YET_REVEALED:** output basato su hash; non è stata
    trovata una rivelazione della chiave associata nei dati analizzati.
-   **SCRIPT_REVEALED_KEYS:** script rivelato che contiene una o più
    chiavi pubbliche.
-   **TEMPORARY_MEMPOOL_EXPOSURE:** chiave osservata in una transazione
    non confermata, se il monitoraggio mempool è attivo.
-   **UNKNOWN_OR_PARTIAL:** dati insufficienti o script non supportato.

### Etichette sintetiche per l'interfaccia

-   **Esposizione persistente rilevata**
-   **Esposizione non rilevata nei dati analizzati**
-   **Esposizione temporanea osservata**
-   **Analisi parziale / non determinabile**

Evitare le parole "sicuro", "immune", "hackerabile" o "compromesso" come
conclusioni automatiche.

### Punteggio opzionale

Se in futuro viene introdotto un punteggio, deve essere trasparente,
documentato, versionato e non deve fingere di misurare la probabilità di
furto. Preferire una matrice di evidenze a un numero unico.

------------------------------------------------------------------------

## 6. Architettura tecnica proposta

### 6.1 Struttura logica

``` text
Frontend web (IT/EN)
        |
        v
Input & validation layer
        |
        v
Analysis orchestrator
        |
        +---- Blockchain data adapter
        |          |
        |          +---- Bitcoin Core RPC (preferito)
        |          +---- Electrum server / indexer
        |          +---- Provider API (fallback configurabile)
        |
        v
Transaction & script decoder
        |
        v
Exposure analysis engine
        |
        v
Evidence / rule engine (versionato)
        |
        v
Results API / local result model
        |
        +---- Dashboard
        +---- Detailed UTXO table
        +---- IT/EN explanations
        +---- PDF / JSON export
```

### 6.2 Stack suggerito

Stack indicativo, da confermare dall'AI sviluppatrice prima di
implementare:

-   **Frontend:** Next.js + TypeScript.
-   **UI:** React, componenti accessibili, design responsive.
-   **Internazionalizzazione:** next-intl o soluzione equivalente, con
    dizionari IT/EN.
-   **Motore Bitcoin:** libreria consolidata e mantenuta per
    parsing/encoding Bitcoin; evitare di implementare primitive
    crittografiche da zero.
-   **Backend:** API TypeScript oppure servizio dedicato Rust se
    necessario per parsing ad alte prestazioni.
-   **Dati:** Bitcoin Core RPC tramite nodo proprio; in alternativa
    Electrum/indexer affidabile.
-   **Test:** unit test, integration test, test su regtest e fixture di
    transazioni reali anonimizzate/pubbliche.
-   **Deploy:** container Docker e hosting statico/serverless solo se
    compatibile con il modello dati e privacy.

L'AI deve verificare le versioni correnti delle librerie e la loro
manutenzione prima di sceglierle. Non deve inventare pacchetti o usare
dipendenze abbandonate.

### 6.3 Scelta della sorgente blockchain

**Preferenza:** nodo Bitcoin Core controllato dal progetto, con
indicizzazione necessaria per interrogare gli indirizzi e la cronologia.
Bitcoin Core non offre automaticamente un indice completo per qualsiasi
indirizzo: l'architettura deve dichiarare quale indicizzazione è
installata.

**Alternative:** server Electrum o provider API. In questo caso: -
documentare il provider; - non inviare xpub/descriptor se non
strettamente necessario e con consenso esplicito; - non registrare gli
indirizzi nelle analytics; - gestire rate limit e indisponibilità; -
rendere visibile all'utente la fonte dei dati.

Non basare l'analisi solo sul saldo restituito da un explorer: servono
transazioni, script e UTXO con prove verificabili.

------------------------------------------------------------------------

## 7. Pipeline di analisi

Per ogni indirizzo:

1.  Validare checksum, encoding e rete.
2.  Ottenere la cronologia delle transazioni.
3.  Identificare output pertinenti e UTXO non spesi.
4.  Decodificare ogni scriptPubKey.
5.  Classificare lo script, senza affidarsi esclusivamente al prefisso.
6.  Cercare chiavi pubbliche nei dati on-chain pertinenti:
    -   scriptPubKey;
    -   scriptSig;
    -   witness;
    -   redeemScript;
    -   witnessScript;
    -   dati di script path Taproot, se rivelati.
7.  Collegare la chiave rivelata agli output pertinenti usando regole
    specifiche per tipo di script.
8.  Verificare riutilizzo di indirizzo/chiave e output successivi.
9.  Assegnare uno stato con motivazione ed evidenza.
10. Produrre report e riferimenti ai txid/vout.

### Requisiti di correttezza

-   La chiave pubblica vista in un input deve essere collegata
    all'output precedente corretto, non a tutti gli output della
    transazione.
-   Gestire transazioni con più input e più output.
-   Non confondere change output, recipient output e wallet ownership.
-   Non dedurre la proprietà di un indirizzo da euristiche di
    clustering.
-   Non interpretare la mancata individuazione di una chiave come prova
    assoluta di non esposizione.
-   Per Taproot, distinguere output key, internal key e script-path
    data.
-   Per P2SH/P2WSH, classificare in base al redeemScript/witnessScript
    effettivamente rivelato.
-   Gestire multisig e script non standard con risultati parziali quando
    necessario.
-   Considerare conferme e mempool separatamente.

------------------------------------------------------------------------

## 8. Privacy e sicurezza

La privacy è un requisito centrale: l'utente deve poter controllare un
indirizzo senza creare un profilo tracciabile.

### Regole obbligatorie

-   Non chiedere né accettare seed phrase, private key, password o file
    wallet contenenti segreti.
-   Non implementare funzioni di firma o invio transazioni.
-   Non salvare gli indirizzi analizzati per impostazione predefinita.
-   Nessun indirizzo, xpub o descriptor nei log applicativi, analytics,
    crash report o telemetria.
-   Nessun invio di xpub/descriptor a servizi esterni senza consenso
    informato; preferire elaborazione locale.
-   HTTPS obbligatorio in produzione.
-   Rate limiting e protezione dagli abusi.
-   Validazione rigorosa di input e risposte dei provider.
-   Dipendenze bloccate e aggiornate; scansione delle vulnerabilità.
-   Content Security Policy e protezioni web standard.
-   Nessuna pubblicità comportamentale.
-   Informativa privacy chiara e minimizzazione dei dati.

### Avviso all'utente

"Un indirizzo Bitcoin è pubblico, ma collegarlo a una persona può
rivelare informazioni finanziarie. L'analisi non richiede chiavi
private. Non inserire mai seed phrase o credenziali."

------------------------------------------------------------------------

## 9. Interfaccia e UX

### Schermata iniziale

-   Logo e nome BTC Quantum Check.
-   Selettore lingua IT / EN.
-   Spiegazione breve e non allarmistica.
-   Due modalità: "Analizza un indirizzo" e "Analisi wallet".
-   Campo indirizzo e pulsante "Analizza".
-   Link a metodologia, privacy, codice sorgente e FAQ.

### Pagina risultati

Sezioni:

1.  **Riepilogo:** risultato sintetico e data dell'analisi.
2.  **Esposizione:** chiavi pubbliche rilevate e tipo di evidenza.
3.  **UTXO:** tabella con txid, vout, importo, script type, stato e
    motivazione.
4.  **Cronologia:** eventi di spesa/rivelazione rilevanti.
5.  **Raccomandazioni:** indicazioni generali e cautele.
6.  **Metodologia:** regole e limiti applicati.

### Design

-   Aspetto sobrio, professionale e affidabile.
-   Mobile-first, accessibile e leggibile.
-   Colori di stato non allarmistici.
-   Non usare un grande indicatore rosso/verde senza spiegazione.
-   Ogni stato deve avere un testo descrittivo e un link alla prova
    on-chain.

### Lingue

Tutti i testi UI, errori, tooltip, report e FAQ devono essere
disponibili in italiano e inglese. Non duplicare la logica: usare chiavi
di traduzione.

------------------------------------------------------------------------

## 10. Roadmap di sviluppo

### Fase 0 --- Ricerca e definizione tecnica

-   Verificare BIP e documentazione Bitcoin correnti.
-   Definire esattamente le regole per ogni script type.
-   Selezionare librerie e sorgenti dati.
-   Preparare threat model e privacy model.
-   Produrre esempi di transazioni di test.

**Deliverable:** decisioni architetturali (ADR), matrice di
classificazione, threat model.

### Fase 1 --- MVP indirizzo singolo

-   Frontend IT/EN.
-   Validazione indirizzo.
-   Recupero transazioni e UTXO.
-   Parser script e transazioni.
-   Motore di esposizione persistente.
-   Risultati con evidenze e limiti.
-   Test automatici.
-   Deploy di una demo.

**Criterio di completamento:** per una serie di casi noti, il risultato
deve corrispondere alle fixture e spiegare la prova tecnica.

### Fase 2 --- Analisi multi-indirizzo e wallet watch-only

-   Inserimento lista di indirizzi.
-   Descriptor pubblici.
-   Supporto xpub solo con elaborazione locale e avvisi privacy.
-   Gap limit e derivation range configurabili.
-   Report aggregato.
-   Esportazione JSON/PDF.

### Fase 3 --- Funzioni avanzate

-   Monitoraggio mempool per esposizione temporanea.
-   Supporto script complessi e casi meno comuni.
-   Nodo proprio e verifiche indipendenti.
-   Dashboard aggregata e anonima della community, solo con opt-in e
    dati non riconducibili agli utenti.
-   Aggiornamento delle regole in base all'evoluzione dei BIP.

### Fase 4 --- Governance open source

-   Repository pubblico.
-   Licenza permissiva da valutare (MIT o Apache-2.0).
-   CONTRIBUTING e SECURITY policy.
-   Processo di review per modifiche alle regole.
-   Issue template per falsi positivi/falsi negativi.
-   Release versionate e changelog.
-   Audit indipendente prima di promuovere il servizio come strumento di
    riferimento.

------------------------------------------------------------------------

## 11. Piano di test

Preparare fixture per almeno questi casi:

1.  P2PK con chiave pubblica nello script.
2.  P2PKH mai speso.
3.  P2PKH speso, con chiave pubblica rivelata nell'input.
4.  P2PKH riutilizzato con UTXO successivo.
5.  P2WPKH mai speso.
6.  P2WPKH speso, chiave nel witness.
7.  P2WSH con witnessScript contenente chiavi.
8.  P2SH multisig con redeemScript rivelato.
9.  P2TR con output key visibile.
10. P2TR speso via key path.
11. P2TR speso via script path.
12. Indirizzo invalido o di rete diversa.
13. Script sconosciuto/non standard.
14. Transazione non confermata, se il modulo mempool è attivo.
15. Wallet multi-indirizzo con change e gap limit.

Per ogni fixture salvare: - raw transaction o dati riproducibili; - txid
e vout; - risultato atteso; - motivazione; - versione delle regole.

Testare anche provider indisponibili, dati incompleti, rate limit, input
malevoli e tentativi di inserire seed phrase.

------------------------------------------------------------------------

## 12. Criteri di accettazione dell'MVP

L'MVP è pronto per una beta pubblica solo se:

-   Analizza correttamente indirizzi mainnet supportati.
-   Distingue almeno P2PK, P2PKH, P2SH, P2WPKH, P2WSH e P2TR.
-   Individua le chiavi pubbliche direttamente presenti negli output e
    quelle rivelate nelle spese.
-   Collega le rivelazioni agli UTXO pertinenti.
-   Riconosce i casi di riutilizzo rilevanti.
-   Distingue fondi spesi e UTXO correnti.
-   Mostra prove e spiegazioni per ogni classificazione.
-   Segnala esplicitamente i casi non supportati.
-   Non presenta "nessuna esposizione rilevata" come garanzia di
    sicurezza.
-   Non richiede segreti e non conserva input sensibili.
-   Offre UI e report in italiano e inglese.
-   Supera tutte le fixture e i test di regressione.

------------------------------------------------------------------------

## 13. Rischi e limiti da comunicare

-   La capacità di un computer quantistico di rompere secp256k1 non è
    oggi dimostrata su scala utile per rubare BTC.
-   Non esiste una data certa per un attacco pratico.
-   La visibilità di una chiave pubblica è un indicatore di esposizione,
    non la prova che la chiave privata sia stata recuperata.
-   La finestra di attacco sulle transazioni non confermate è difficile
    da quantificare.
-   La scansione di un singolo indirizzo non equivale all'analisi
    completa del wallet.
-   Un xpub può compromettere la privacy anche se non consente da solo
    di spendere i fondi.
-   Gli explorer possono avere dati incompleti o ritardi.
-   I BIP relativi alla mitigazione quantistica possono cambiare stato e
    contenuto: le regole devono essere aggiornabili e citare la versione
    consultata.

------------------------------------------------------------------------

## 14. Fonti tecniche iniziali

Le fonti devono essere ricontrollate dall'AI sviluppatrice prima
dell'implementazione e mantenute aggiornate.

-   Bitcoin Developer Guide --- Transactions:
    https://developer.bitcoin.org/devguide/transactions.html
-   Bitcoin Core --- Output Descriptors:
    https://github.com/bitcoin/bitcoin/blob/master/doc/descriptors.md
-   BIP 341 --- Taproot:
    https://github.com/bitcoin/bips/blob/master/bip-0341.mediawiki
-   BIP 342 --- Tapscript:
    https://github.com/bitcoin/bips/blob/master/bip-0342.mediawiki
-   BIP 360 --- Pay-to-Merkle-Root (P2MR), stato Draft al momento della
    redazione: https://bitcoin.org/bip/360/
-   Repository BIPs: https://github.com/bitcoin/bips
-   Bitcoin Core RPC documentation: https://bitcoincore.org/en/doc/

Non assumere che una proposta BIP in stato Draft sia attiva sulla
mainnet. Verificare sempre lo stato ufficiale corrente.

------------------------------------------------------------------------

## 15. Istruzioni operative per l'AI sviluppatrice

Agisci come un team senior composto da architetto software, sviluppatore
Bitcoin, esperto di sicurezza applicativa e UX designer.

### Prima di scrivere codice

1.  Leggi integralmente questo documento.
2.  Verifica le fonti e lo stato attuale dei BIP.
3.  Evidenzia eventuali errori, ambiguità o regole tecniche non
    dimostrate.
4.  Proponi una matrice definitiva di classificazione per script e UTXO.
5.  Proponi lo stack e motiva le scelte.
6.  Definisci API, modelli dati, threat model e piano dei test.
7.  Presenta un piano di implementazione incrementale.

Non iniziare con un prototipo superficiale che si limita a leggere il
prefisso dell'indirizzo.

### Durante lo sviluppo

-   Procedi per milestone verificabili.
-   Crea test prima o insieme alle regole di classificazione.
-   Non inventare dati blockchain o risultati.
-   Non nascondere casi non supportati.
-   Mantieni separati fetcher, parser, regole, API e UI.
-   Documenta ogni regola con fonte e fixture.
-   Non memorizzare indirizzi, xpub o descriptor nei log.
-   Non introdurre funzioni di firma o custodia.
-   Non modificare la semantica dei livelli di rischio senza aggiornare
    test e documentazione.

### Output richiesti

1.  Repository completo e avviabile.
2.  README in italiano e inglese.
3.  Architettura e decisioni tecniche documentate.
4.  Suite di test e fixture.
5.  Istruzioni per esecuzione locale e deploy.
6.  File `.env.example` senza segreti.
7.  Informativa privacy e disclaimer tecnico.
8.  Report di verifica delle classificazioni.

### Regola finale

La priorità assoluta è la correttezza tecnica. È preferibile restituire
"analisi parziale" piuttosto che classificare erroneamente un UTXO.
L'app deve essere uno strumento educativo e di analisi verificabile, non
una promessa di protezione o previsione del rischio quantistico.

------------------------------------------------------------------------

## 16. Decisioni ancora da confermare

Queste decisioni non devono essere inventate dall'AI sviluppatrice:

-   Dominio e hosting definitivo.
-   Nome e disponibilità del marchio.
-   Licenza open source finale.
-   Nodo Bitcoin proprio oppure provider esterno per la prima beta.
-   Eventuale backend o elaborazione completamente locale.
-   Limiti gratuiti di utilizzo e protezione anti-abuso.
-   Modalità e frequenza di aggiornamento delle regole.

**Direzione raccomandata:** realizzare prima un MVP affidabile per
singolo indirizzo, con analisi on-chain riproducibile; estendere solo
dopo i test alla scansione wallet tramite indirizzi multipli, descriptor
e xpub elaborati localmente.

------------------------------------------------------------------------

## 17. Guida educativa integrata (IT/EN)

L'app deve includere una sezione educativa accessibile dalla navigazione
principale, pensata per utenti senza conoscenze tecniche. Il tono deve
essere semplice, non allarmistico e corretto dal punto di vista
scientifico.

### Struttura della guida

1.  **Bitcoin in parole semplici**
    -   Che cos'è un indirizzo Bitcoin.
    -   Che cosa sono una transazione e un UTXO.
    -   Differenza tra wallet, indirizzo e saldo.
2.  **Chiave pubblica e chiave privata**
    -   La chiave privata autorizza la spesa.
    -   La chiave pubblica permette di verificare le firme e, in alcuni
        script, è resa pubblica on-chain.
    -   L'indirizzo è spesso un identificatore derivato, non la chiave
        pubblica stessa.
    -   Perché non bisogna mai condividere seed phrase o chiavi private.
3.  **Che cosa cambia con i computer quantistici**
    -   Spiegazione intuitiva dei computer quantistici.
    -   Che cosa fa l'algoritmo di Shor in teoria.
    -   Perché la crittografia a curve ellittiche potrebbe essere
        vulnerabile a un computer quantistico sufficientemente potente e
        corretto.
    -   Perché questo non significa che oggi i BTC siano automaticamente
        a rischio immediato.
4.  **Perché alcuni indirizzi espongono prima la chiave pubblica**
    -   Esempi illustrativi di P2PK, P2PKH, P2WPKH, P2SH, P2WSH e P2TR.
    -   Spiegazione del riutilizzo degli indirizzi.
    -   Differenza tra chiave pubblica visibile nell'output e chiave
        rivelata al momento della spesa.
5.  **Come leggere il risultato di BTC Quantum Check**
    -   Significato degli stati di esposizione.
    -   Che cosa si può dedurre e che cosa non si può dedurre.
    -   Perché "esposizione rilevata" non significa "chiave privata
        rubata".
    -   Perché "esposizione non rilevata" non equivale a garanzia
        assoluta.
6.  **Buone pratiche**
    -   Evitare il riutilizzo degli indirizzi.
    -   Non condividere seed phrase, private key o credenziali.
    -   Verificare sempre gli avvisi e le fonti.
    -   Non spostare fondi sulla base di un allarme non verificato.
7.  **Glossario**
    -   Indirizzo, wallet, seed phrase, chiave pubblica, chiave privata,
        UTXO, script, output, input, ECDSA, Schnorr, Taproot, mempool,
        descriptor, xpub, post-quantum.

### Requisiti editoriali

-   Ogni capitolo deve essere disponibile in italiano e inglese.
-   Ogni concetto tecnico deve avere una spiegazione semplice e, dove
    utile, un approfondimento facoltativo.
-   Usare esempi fittizi, mai indirizzi presentati come appartenenti a
    utenti reali.
-   Inserire riferimenti alle fonti tecniche primarie e la data
    dell'ultimo controllo.
-   Separare fatti verificabili, ipotesi scientifiche e scenari futuri.
-   La guida non deve dare consulenza finanziaria né raccomandare
    trasferimenti automatici di fondi.

------------------------------------------------------------------------

## 18. Sezione donazioni e sostegno allo sviluppatore

Prevedere una pagina autonoma e ben visibile: **"Sostieni BTC Quantum
Check" / "Support BTC Quantum Check"**.

La pagina deve comunicare con chiarezza che il progetto è gratuito per
la community e che le donazioni sono volontarie. La pagina deve
distinguere il sostegno allo sviluppo e alla manutenzione del progetto
da eventuali costi operativi.

### Contenuti della pagina

-   Presentazione del progetto e del lavoro necessario per mantenerlo.
-   Spiegazione dell'uso previsto delle donazioni: sviluppo,
    manutenzione, infrastruttura, sicurezza, documentazione e
    traduzioni.
-   Indicazione trasparente del beneficiario: lo
    sviluppatore/manutentore del progetto, secondo la formulazione che
    il titolare confermerà.
-   Donazioni Bitcoin on-chain e, se tecnicamente sostenibile, Lightning
    Network.
-   QR code e pulsante per copiare l'indirizzo.
-   Avviso che gli invii Bitcoin sono normalmente irreversibili e che
    l'utente deve verificare rete e indirizzo prima di inviare.
-   Rendicontazione volontaria e aggregata delle donazioni e delle
    spese, senza esporre dati personali dei donatori.

### Requisiti di sicurezza

-   Usare un wallet dedicato alle donazioni, separato dai fondi
    personali e dai fondi operativi.
-   Gli indirizzi di donazione devono essere configurati dal titolare
    tramite variabili di configurazione o pannello sicuro, mai inventati
    dall'AI.
-   Non inserire seed phrase o chiavi private nel repository, nel
    frontend, nel backend o nei log.
-   Il sito deve mostrare solo indirizzi pubblici e dati di pagamento
    strettamente necessari.
-   Non custodire fondi per conto degli utenti e non implementare
    funzioni di invio.
-   Prima della pubblicazione, il titolare deve verificare personalmente
    indirizzi, rete, QR code e beneficiario.
-   Non dichiarare che le donazioni siano deducibili fiscalmente o che
    abbiano uno specifico trattamento fiscale senza verifica
    professionale e giurisdizionale.

### Decisioni da confermare dal titolare

-   Testo definitivo che identifica il beneficiario delle donazioni.
-   Indirizzo Bitcoin on-chain dedicato.
-   Eventuale endpoint o servizio Lightning da usare.
-   Se pubblicare una rendicontazione periodica e con quale livello di
    dettaglio.
-   Eventuale informativa legale/fiscale applicabile.

------------------------------------------------------------------------

## 19. Ambiente di sviluppo e flusso di lavoro confermato

### Scelte del titolare

-   **Sistema di lavoro:** PC Windows.
-   **Agente di sviluppo principale:** Claude Code.
-   **IDE di supporto:** PyCharm.
-   **Controllo versione e repository remoto:** account GitHub già
    esistente.
-   **Ruolo dell'AI sviluppatrice:** Claude Code legge il piano, propone
    modifiche, implementa, esegue test e aggiorna la documentazione.
-   **Ruolo di PyCharm:** apertura del progetto, navigazione del codice,
    ispezione, terminale, debug e test secondo le funzionalità
    disponibili e la configurazione del progetto.

### Organizzazione raccomandata

1.  Creare un nuovo repository GitHub dedicato a `btc-quantum-check`,
    oppure concordare il nome definitivo prima della creazione.
2.  Clonare il repository sul PC Windows in una cartella di lavoro
    stabile.
3.  Aprire la stessa cartella in PyCharm.
4.  Usare Claude Code dalla directory radice del repository, in modo che
    possa leggere il piano e i file del progetto.
5.  Conservare il piano in `docs/PROJECT_PLAN.md`.
6.  Conservare le decisioni architetturali in `docs/adr/`.
7.  Usare branch separati per nuove funzionalità; evitare modifiche
    dirette al branch principale senza test e revisione.
8.  Eseguire i test prima di ogni commit significativo.
9.  Usare GitHub per backup, issue, pull request, versioni e
    collaborazione.

### File iniziali del repository

``` text
btc-quantum-check/
├── docs/
│   ├── PROJECT_PLAN.md
│   ├── EDUCATION_CONTENT_PLAN.md
│   ├── DONATIONS.md
│   ├── SECURITY.md
│   └── adr/
├── src/                  # da definire in base allo stack scelto
├── tests/
├── public/
├── README.md
├── CONTRIBUTING.md
├── LICENSE
├── .gitignore
└── .env.example
```

La struttura definitiva `src/` e le cartelle applicative saranno
stabilite dopo la scelta dello stack e non devono essere create in modo
arbitrario prima della fase di progettazione tecnica.

### Istruzioni aggiuntive per Claude Code

Prima di creare o modificare file:

1.  Leggere `docs/PROJECT_PLAN.md` per intero.
2.  Verificare lo stato effettivo del repository e non sovrascrivere
    file esistenti.
3.  Mostrare un piano delle modifiche proposte.
4.  Chiedere conferma prima di operazioni distruttive, pubblicazione,
    push o modifica di configurazioni sensibili.
5.  Non inserire segreti, token, seed phrase, private key o credenziali
    in file versionati.
6.  Aggiornare test e documentazione insieme alle modifiche.
7.  Riassumere file creati/modificati, test eseguiti ed eventuali
    problemi residui.

------------------------------------------------------------------------

## 20. Prompt iniziale consigliato per Claude Code

Quando il repository è pronto e questo documento è stato copiato in
`docs/PROJECT_PLAN.md`, usare il seguente prompt:

> Leggi integralmente `docs/PROJECT_PLAN.md`. Non iniziare ancora a
> implementare l'applicazione.
>
> Il progetto si chiama BTC Quantum Check. Lavoriamo su PC Windows. Tu
> sei l'agente di sviluppo principale tramite Claude Code; PyCharm è
> l'IDE di supporto e GitHub è il repository remoto già disponibile.
>
> Per prima cosa ispeziona il repository senza modificare o cancellare
> file. Poi: 1. Riassumi obiettivi, requisiti e vincoli. 2. Verifica le
> affermazioni tecniche e lo stato aggiornato dei BIP citati. 3.
> Evidenzia eventuali errori o ambiguità nella classificazione
> dell'esposizione quantistica. 4. Proponi stack, struttura delle
> cartelle, sorgente dati blockchain e strategia privacy. 5. Definisci
> modelli dati, interfacce dei moduli, API e piano dei test. 6. Prepara
> una roadmap per milestone. 7. Includi la guida educativa IT/EN e la
> pagina donazioni, senza inventare indirizzi o dati del beneficiario.
>
> Presenta prima il risultato della progettazione e le decisioni che
> richiedono approvazione. Non generare codice applicativo finché il
> titolare non approva l'architettura. Non chiedere mai seed phrase o
> chiavi private e non implementare custodia o firma di transazioni.
