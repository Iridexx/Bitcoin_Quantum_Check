import { describe, expect, it } from 'vitest';
import { parseInput } from '../../src/core/input/parseInput.js';

const ok = (s: string) => {
  const r = parseInput(s);
  if (!r.ok) throw new Error(r.error);
  return r.target;
};
const err = (s: string) => {
  const r = parseInput(s);
  return r.ok ? 'OK' : r.error;
};

describe('parseInput (fixture 12: invalid / wrong network)', () => {
  it('classifies by script, for every mainnet address type', () => {
    expect(ok('1Q2TWHE3GMdB6BZKafqwxXtWAWgFt5Jvm3')).toMatchObject({ scriptType: 'p2pkh', scriptPubKey: '76a914fc916f213a3d7f1369313d5fa30f6168f9446a2d88ac' });
    expect(ok('bc1qv7m680y42mhaz2nn6lkndykm7ydfu5kyj6ta9j')).toMatchObject({ scriptType: 'p2wpkh', scriptPubKey: '001467b7a3bc9556efd12a73d7ed3692dbf11a9e52c4' });
    expect(ok('bc1pge0tgdp5c9wmjlq3ge694fne4jterr773u9amv0m4jum2cxa255s3r7k2j').scriptType).toBe('p2tr');
    expect(ok('3EktnHQD7RiAE6uzMj2ZifT9YgRrkSgzQX').scriptType).toBe('p2sh');
  });
  it('accepts an all-uppercase bech32 address and normalizes it', () => {
    expect(ok('BC1QV7M680Y42MHAZ2NN6LKNDYKM7YDFU5KYJ6TA9J').value).toBe('bc1qv7m680y42mhaz2nn6lkndykm7ydfu5kyj6ta9j');
  });
  it('rejects mixed-case bech32 and bad checksums', () => {
    expect(err('bc1qV7m680y42mhaz2nn6lkndykm7ydfu5kyj6ta9j')).toBe('INVALID');
    expect(err('bc1qv7m680y42mhaz2nn6lkndykm7ydfu5kyj6ta9k')).toBe('INVALID');
    expect(err('1Q2TWHE3GMdB6BZKafqwxXtWAWgFt5Jvm4')).toBe('INVALID');
  });
  it('rejects testnet addresses as WRONG_NETWORK', () => {
    expect(err('tb1qw508d6qejxtdg4y5r3zarvary0c5xw7kxpjzsx')).toBe('WRONG_NETWORK');
    expect(err('mipcBbFg9gMiCh81Kj8tqqdgoZub1ZJRfn')).toBe('WRONG_NETWORK');
  });
  it('accepts a raw public key as P2PK', () => {
    expect(ok('02b09855fdde507039f27eebe3005e2988f1ecb59f09ef8b52788b65c61a96c523')).toMatchObject({ kind: 'pubkey', scriptType: 'p2pk' });
  });
  it('refuses secrets without echoing them', () => {
    // Well-known example WIF from the Bitcoin wiki (public test value).
    expect(err('5HueCGU8rMjxEXxiPuD5BDku4MkFqeZyd4dZ1jvhTVqvbTLvyTJ')).toBe('SECRET_DETECTED');
    expect(err('abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon about')).toBe('SECRET_DETECTED');
    expect(err('xprv9s21ZrQH143K3QTDL4LXw2F7HEK3wJUD2nW2nRk4stbPy6cq3jPPqjiChkVvvNKmPGJxWUtg6LnF5kejMRNNU3TGtRBeJgk33yuGBxrMPHi')).toBe('SECRET_DETECTED');
  });
  it('signals phase-2 inputs as not supported yet', () => {
    expect(err('xpub661MyMwAqRbcFtXgS5sYJABqqG9YLmC4Q1Rdap9gSE8NqtwybGhePY2gZ29ESFjqJoCu1Rupje8YtGqsefD265TMg7usUDFdp6W1EGMcet8')).toBe('XPUB_NOT_SUPPORTED_YET');
    expect(err('wpkh([d34db33f/84h/0h/0h]xpub.../0/*)')).toBe('DESCRIPTOR_NOT_SUPPORTED_YET');
  });
  it('64-hex is ambiguous (txid or private key) and refused', () => {
    expect(err('f4184fc596403b9d638783cf57adfe4c75c605f6356fbc91338530e9831e9e16')).toBe('HEX64_AMBIGUOUS');
  });
  it('handles empty and oversized input', () => {
    expect(err('   ')).toBe('EMPTY');
    expect(err('1'.repeat(300))).toBe('TOO_LONG');
  });
});
