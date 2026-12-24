// Tanggal "hari ini" menurut zona waktu Asia/Jakarta (YYYY-MM-DD).
// Jangan pakai toISOString() untuk tanggal default form: itu UTC, sehingga
// pukul 00.00-06.59 WIB tanggalnya masih hari kemarin.
const jakartaDateFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Jakarta',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

export function jakartaTodayIso(now: Date = new Date()): string {
  return jakartaDateFormatter.format(now);
}
