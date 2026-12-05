import QRCode from 'qrcode';
import { useEffect, useState } from 'react';
import type { DonationConfig } from '../../config/donations';
import { useI18n } from '../../i18n';

export function DonatePage({ config }: { config: DonationConfig }) {
  const { t, lang } = useI18n();
  return (
    <section className="page prose">
      <h1>{t.donate.title}</h1>
      <p>{t.donate.intro}</p>
      <p>
        <strong>{t.donate.beneficiary}:</strong> {config.beneficiary[lang]}
      </p>
      <p className="alert">{t.donate.warning}</p>
      <PayTarget label={t.donate.onchain} value={config.btcAddress} uri={`bitcoin:${config.btcAddress}`} />
      {config.lightning && <PayTarget label={t.donate.lightning} value={config.lightning} uri={`lightning:${config.lightning}`} />}
      <p className="muted small">{t.donate.noTax}</p>
    </section>
  );
}

function PayTarget({ label, value, uri }: { label: string; value: string; uri: string }) {
  const { t } = useI18n();
  const [qr, setQr] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    let alive = true;
    QRCode.toDataURL(uri, { errorCorrectionLevel: 'M', margin: 2, width: 240 }).then((d) => alive && setQr(d), () => alive && setQr(null));
    return () => {
      alive = false;
    };
  }, [uri]);
  async function copy() {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* clipboard unavailable: the value is selectable on screen */
    }
  }
  return (
    <div className="pay-target">
      <h2>{label}</h2>
      {qr && <img src={qr} alt={`QR ${label}`} width={240} height={240} />}
      <p className="mono address">{value}</p>
      <button type="button" onClick={copy}>
        {copied ? t.donate.copied : t.donate.copy}
      </button>
    </div>
  );
}
