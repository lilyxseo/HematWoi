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

// Tanggal kalender lokal (YYYY-MM-DD) dari Date yang dibangun dari komponen
// lokal (mis. awal bulan / startOfDay). toISOString() menggesernya ke hari
// sebelumnya di zona UTC+ seperti WIB: 1 Des 00.00 WIB = 30 Nov 17.00 UTC.
export function localDateIso(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}
