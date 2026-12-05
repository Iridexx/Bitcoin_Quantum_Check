# Donations page

The "Support / Sostieni" page is built but **hidden** until the owner sets all of these build-time variables (Cloudflare Pages → Settings → Environment variables):

| Variable | Required | Notes |
|---|---|---|
| `VITE_DONATION_BTC_ADDRESS` | yes | Mainnet address of a **dedicated** donation wallet. Validated at build; invalid → page hidden. |
| `VITE_DONATION_BENEFICIARY_IT` | yes | Text identifying the beneficiary (Italian). |
| `VITE_DONATION_BENEFICIARY_EN` | yes | Same, English. |
| `VITE_DONATION_LIGHTNING_ADDRESS` | no | Lightning address (`name@domain`). |

Rules: never commit addresses, seeds or keys; nothing is invented by the code. Before publishing, the owner verifies address, network, QR code (scan it with a wallet) and beneficiary text. The page shows: purpose of donations, beneficiary, QR + copy button, irreversibility warning, no tax claims. Periodic aggregated reporting: owner decision (open).
