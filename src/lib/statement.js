export function parseCSV(text) {
  const records = [];
  let row = [], field = "", quoted = false;
  const source = String(text || "").replace(/^\uFEFF/, "");
  const firstLine = source.split(/\r?\n/, 1)[0] || "";
  const separator = firstLine.includes(";") && !firstLine.includes(",") ? ";" : ",";
  for (let i = 0; i < source.length; i++) {
    const c = source[i];
    if (c === '"') {
      if (quoted && source[i + 1] === '"') { field += '"'; i++; }
      else quoted = !quoted;
    } else if (!quoted && c === separator) { row.push(field.trim()); field = ""; }
    else if (!quoted && (c === "\n" || c === "\r")) {
      if (c === "\r" && source[i + 1] === "\n") i++;
      row.push(field.trim()); if (row.some(Boolean)) records.push(row); row = []; field = "";
    } else field += c;
  }
  if (quoted) throw new Error("CSV memiliki tanda kutip yang belum ditutup.");
  row.push(field.trim()); if (row.some(Boolean)) records.push(row);
  const headers = records.shift() || [];
  if (headers.some(h => !h) || new Set(headers).size !== headers.length) throw new Error("Nama kolom CSV kosong atau duplikat.");
  const rows = records.map(cols => Object.fromEntries(headers.map((h, i) => [h, cols[i] ?? ""])));
  return { headers, rows };
}

export function parseOFX(text) {
  const rows = [];
  const trnRegex = /<STMTTRN>([\s\S]*?)<\/STMTTRN>/gi;
  let match;
  while ((match = trnRegex.exec(text))) {
    const block = match[1];
    const getTag = (tag) => {
      const m = new RegExp(`<${tag}>([^<]+)`, "i").exec(block);
      return m ? m[1].trim() : "";
    };
    let date = getTag("DTPOSTED").slice(0, 8);
    if (/^\d{8}$/.test(date)) {
      date = `${date.slice(0, 4)}-${date.slice(4, 6)}-${date.slice(6, 8)}`;
    }
    const amount = parseFloat(getTag("TRNAMT") || "0");
    const note = getTag("MEMO") || getTag("NAME");
    rows.push({ date, amount, note });
  }
  return { headers: ["date", "amount", "note"], rows };
}

export function normalizeRows(rows, mapping) {
  return rows.map((r) => {
    let date = String(r[mapping.date] || "").trim();
    if (/^\d{8}$/.test(date)) {
      date = `${date.slice(0, 4)}-${date.slice(4, 6)}-${date.slice(6, 8)}`;
    } else {
      const d = new Date(date);
      if (!isNaN(d)) date = d.toISOString().slice(0, 10);
    }
    const rawAmount = String(r[mapping.amount] ?? "").trim();
    const amount = rawAmount === "" ? NaN : Number(rawAmount);
    if (/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      const check = new Date(date + "T00:00:00Z");
      if (Number.isNaN(check.getTime()) || check.toISOString().slice(0, 10) !== date) date = "";
    } else date = "";
    const note = String(r[mapping.note] || "");
    return { date, amount, note };
  });
}

export function isDuplicate(row, txs) {
  const amt = Math.abs(Number(row.amount));
  const note = (row.note || "").trim().toLowerCase();
  return txs.some(
    (t) =>
      t.date === row.date &&
      Math.abs(Number(t.amount)) === amt &&
      (t.note || "").trim().toLowerCase() === note
  );
}
