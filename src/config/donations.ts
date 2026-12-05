import { parseInput } from '../core/input/parseInput';

/**
 * Donation settings come ONLY from the owner's build configuration
 * (Cloudflare Pages env vars). Nothing is hard-coded: if the address is
 * missing or invalid, the donation page and its menu link stay hidden.
 */
export interface DonationConfig {
  btcAddress: string;
  lightning: string | null;
  beneficiary: { it: string; en: string };
}

function read(): DonationConfig | null {
  const env = import.meta.env;
  const addr = ((env.VITE_DONATION_BTC_ADDRESS as string | undefined) ?? '').trim();
  const benIt = ((env.VITE_DONATION_BENEFICIARY_IT as string | undefined) ?? '').trim();
  const benEn = ((env.VITE_DONATION_BENEFICIARY_EN as string | undefined) ?? '').trim();
  if (!addr || !benIt || !benEn) return null;
  const parsed = parseInput(addr);
  if (!parsed.ok || parsed.target.kind !== 'address') return null;
  const ln = ((env.VITE_DONATION_LIGHTNING_ADDRESS as string | undefined) ?? '').trim();
  return {
    btcAddress: parsed.target.value,
    lightning: /^[a-z0-9._-]+@[a-z0-9.-]+\.[a-z]{2,}$/i.test(ln) ? ln : null,
    beneficiary: { it: benIt, en: benEn },
  };
}

export const donationConfig: DonationConfig | null = read();
