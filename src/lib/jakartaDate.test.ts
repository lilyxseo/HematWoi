import { describe, expect, it } from 'vitest';
import { jakartaTodayIso, localDateIso } from './jakartaDate';

describe('jakartaTodayIso', () => {
  it('memakai tanggal Jakarta, bukan UTC, pada dini hari WIB', () => {
    // 2026-12-24 00.30 WIB = 2026-12-23 17.30 UTC
    expect(jakartaTodayIso(new Date('2026-12-23T17:30:00Z'))).toBe('2026-12-24');
  });

  it('tetap tanggal yang sama pada siang WIB', () => {
    // 2026-12-24 12.00 WIB = 2026-12-24 05.00 UTC
    expect(jakartaTodayIso(new Date('2026-12-24T05:00:00Z'))).toBe('2026-12-24');
  });
});

describe('localDateIso', () => {
  it('awal bulan lokal tidak mundur ke bulan sebelumnya', () => {
    expect(localDateIso(new Date(2026, 11, 1))).toBe('2026-12-01');
  });

  it('tengah malam lokal tetap tanggal yang sama', () => {
    expect(localDateIso(new Date(2026, 11, 25, 0, 30))).toBe('2026-12-25');
  });
});
