import fs from "node:fs/promises";
import { inflateRawSync } from "node:zlib";
import type { JenisKelamin, StatusWilayah } from "@prisma/client";
import ExcelJS from "exceljs";

export interface ParsedWargaStaging {
  nomorBaris: number;
  nama: string;
  nik: string | null;
  jenisKelamin: JenisKelamin | null;
  tempatLahir: string | null;
  tanggalLahir: string | null; // YYYY-MM-DD (UTC)
  agama: string | null;
  pendidikan: string | null;
  pekerjaan: string | null;
  kewarganegaraan: string;
  hubunganKeluarga: string | null;
  tempatAsal: string | null;
  isKepala: boolean;
  warnings: string[];
  errors: string[];
}

export interface ParsedStagedGroup {
  sourceType: "KK" | "VERIFIKASI";
  sheetName: string;
  nomorBarisMulai: number;
  noKK: string | null;
  namaKepalaKeluarga: string;
  rtAsal: string | null;
  rwAsal: string | null;
  statusWilayah: StatusWilayah;
  catatan: string | null;
  expectedL: number | null;
  expectedP: number | null;
  anggota: ParsedWargaStaging[];
  warnings: string[];
  errors: string[];
}

export interface DetectedColumnMapping {
  field: string;
  label: string;
  headerText: string;
  columnIndex: number;
}

export interface ParsedWorkbookResult {
  mainSheetName: string;
  verifikasiSheetName: string | null;
  headerRowNumber: number;
  columnMappings: DetectedColumnMapping[];
  groups: ParsedStagedGroup[];
}

const KNOWN_AGAMA: Record<string, string> = {
  ISLAM: "ISLAM",
  KRISTEN: "KRISTEN",
  "KRISTEN PROTESTAN": "KRISTEN",
  PROTESTAN: "KRISTEN",
  KATOLIK: "KATOLIK",
  KATHOLIK: "KATOLIK",
  HINDU: "HINDU",
  BUDDHA: "BUDDHA",
  BUDHA: "BUDDHA",
  KONGHUCU: "KONGHUCU",
  KHONGHUCU: "KONGHUCU",
  LAINNYA: "LAINNYA",
};

function cellToString(value: ExcelJS.CellValue): string {
  if (value === null || value === undefined) {
    return "";
  }
  if (value instanceof Date) {
    const year = value.getUTCFullYear();
    const month = String(value.getUTCMonth() + 1).padStart(2, "0");
    const day = String(value.getUTCDate()).padStart(2, "0");
    return `${day}-${month}-${year}`;
  }
  if (typeof value === "object") {
    if ("result" in value && value.result !== undefined) {
      return cellToString(value.result as ExcelJS.CellValue);
    }
    if ("richText" in value && Array.isArray(value.richText)) {
      return value.richText.map((part) => part.text).join("");
    }
    if ("text" in value && typeof value.text === "string") {
      return value.text;
    }
    return "";
  }
  return String(value);
}

function normalizeSpace(text: string): string {
  return text.trim().replace(/\s+/g, " ");
}

function normalizeHeader(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function normalizeRtRw(raw: string): string | null {
  const digits = raw.replace(/\D/g, "");
  if (!digits) {
    return null;
  }
  return digits.padStart(3, "0");
}

function numericRtRw(raw: string | null): number | null {
  if (!raw) {
    return null;
  }
  const digits = raw.replace(/\D/g, "");
  if (!digits) {
    return null;
  }
  return Number.parseInt(digits, 10);
}

function parseGenderValue(raw: string): JenisKelamin | null {
  const norm = normalizeSpace(raw).toUpperCase();
  if (!norm) {
    return null;
  }
  if (
    norm === "L" ||
    norm === "LAKI-LAKI" ||
    norm === "LAKI LAKI" ||
    norm === "LK"
  ) {
    return "L";
  }
  if (
    norm === "P" ||
    norm === "PEREMPUAN" ||
    norm === "WANITA" ||
    norm === "PR"
  ) {
    return "P";
  }
  return null;
}

function parseDateValue(
  rawCell: ExcelJS.CellValue
): { iso: string | null; invalid: boolean } {
  if (rawCell === null || rawCell === undefined) {
    return { iso: null, invalid: false };
  }

  if (
    typeof rawCell === "object" &&
    !(rawCell instanceof Date) &&
    "result" in rawCell &&
    rawCell.result !== undefined
  ) {
    return parseDateValue(rawCell.result as ExcelJS.CellValue);
  }

  if (typeof rawCell === "number" && Number.isFinite(rawCell)) {
    if (rawCell >= 1 && rawCell <= 73415) {
      const ms = Date.UTC(1899, 11, 30) + Math.round(rawCell) * 86400000;
      const date = new Date(ms);
      const year = date.getUTCFullYear();
      const month = String(date.getUTCMonth() + 1).padStart(2, "0");
      const day = String(date.getUTCDate()).padStart(2, "0");
      if (year >= 1900 && year <= 2100) {
        return { iso: `${year}-${month}-${day}`, invalid: false };
      }
    }
    return { iso: null, invalid: true };
  }

  if (rawCell instanceof Date && !Number.isNaN(rawCell.getTime())) {
    const year = rawCell.getUTCFullYear();
    const month = String(rawCell.getUTCMonth() + 1).padStart(2, "0");
    const day = String(rawCell.getUTCDate()).padStart(2, "0");
    if (year < 1900 || year > 2100) {
      return { iso: null, invalid: true };
    }
    return { iso: `${year}-${month}-${day}`, invalid: false };
  }

  const raw = normalizeSpace(cellToString(rawCell));
  if (!raw || raw === "-") {
    return { iso: null, invalid: false };
  }

  // Format DD-MM-YYYY atau DD/MM/YYYY
  const dmy = /^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})$/.exec(raw);
  if (dmy) {
    const day = Number(dmy[1]);
    const month = Number(dmy[2]);
    const year = Number(dmy[3]);
    const date = new Date(Date.UTC(year, month - 1, day));
    if (
      year >= 1900 &&
      year <= 2100 &&
      date.getUTCFullYear() === year &&
      date.getUTCMonth() === month - 1 &&
      date.getUTCDate() === day
    ) {
      return {
        iso: `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`,
        invalid: false,
      };
    }
    return { iso: null, invalid: true };
  }

  // Format DD NamaBulan YYYY (mis. 12 Januari 1980 atau 12-Agu-1980)
  const idMonths: Record<string, number> = {
    jan: 1, januari: 1, january: 1,
    feb: 2, februari: 2, february: 2, peb: 2, pebruari: 2,
    mar: 3, maret: 3, march: 3,
    apr: 4, april: 4,
    mei: 5, may: 5,
    jun: 6, juni: 6, june: 6,
    jul: 7, juli: 7, july: 7,
    agu: 8, agt: 8, agustus: 8, aug: 8, august: 8,
    sep: 9, sept: 9, september: 9,
    okt: 10, oktober: 10, oct: 10, october: 10,
    nov: 11, nop: 11, november: 11, nopember: 11,
    des: 12, desember: 12, dec: 12, december: 12,
  };
  const textDate = /^(\d{1,2})[\s-/]+([a-zA-Z]+)[\s-/]+(\d{4})$/.exec(raw);
  if (textDate) {
    const day = Number(textDate[1]);
    const month = idMonths[textDate[2].toLowerCase()];
    const year = Number(textDate[3]);
    if (month && year >= 1900 && year <= 2100) {
      const date = new Date(Date.UTC(year, month - 1, day));
      if (
        date.getUTCFullYear() === year &&
        date.getUTCMonth() === month - 1 &&
        date.getUTCDate() === day
      ) {
        return {
          iso: `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`,
          invalid: false,
        };
      }
    }
    return { iso: null, invalid: true };
  }

  // Format YYYY-MM-DD atau YYYY/MM/DD
  const ymd = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/.exec(raw);
  if (ymd) {
    const year = Number(ymd[1]);
    const month = Number(ymd[2]);
    const day = Number(ymd[3]);
    const date = new Date(Date.UTC(year, month - 1, day));
    if (
      year >= 1900 &&
      year <= 2100 &&
      date.getUTCFullYear() === year &&
      date.getUTCMonth() === month - 1 &&
      date.getUTCDate() === day
    ) {
      return {
        iso: `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`,
        invalid: false,
      };
    }
    return { iso: null, invalid: true };
  }

  return { iso: null, invalid: true };
}

function parseAgama(raw: string): string | null {
  const norm = normalizeSpace(raw).toUpperCase();
  if (!norm || norm === "-") {
    return null;
  }
  return KNOWN_AGAMA[norm] ?? norm;
}

function parseKewarganegaraan(raw: string): string {
  const norm = normalizeSpace(raw).toUpperCase();
  if (norm === "WNA") {
    return "WNA";
  }
  return "WNI";
}

function isKepalaHubungan(hubungan: string | null): boolean {
  if (!hubungan) {
    return false;
  }
  const norm = normalizeSpace(hubungan).toUpperCase();
  return norm === "KEPALA KELUARGA" || norm === "KK";
}

function parse16DigitId(
  raw: string,
  label: "No. KK" | "NIK"
): { value: string | null; error: string | null } {
  const trimmed = normalizeSpace(raw);
  if (!trimmed || trimmed === "-") {
    return { value: null, error: null };
  }
  // Tolak notasi ilmiah atau teks huruf yang jelas rusak
  if (/[a-zA-Z]/.test(trimmed)) {
    return {
      value: null,
      error: `${label} mengandung huruf atau format tidak valid.`,
    };
  }
  const digits = trimmed.replace(/\D/g, "");
  if (digits.length !== 16) {
    return {
      value: null,
      error: `${label} harus 16 digit (ditemukan ${digits.length} digit).`,
    };
  }
  return { value: digits, error: null };
}

interface ColumnMap {
  no?: number;
  rw?: number;
  rt?: number;
  nama?: number;
  noKK?: number;
  nik?: number;
  tempatLahir?: number;
  tanggalLahir?: number;
  jenisKelamin?: number;
  jenisKelaminL?: number;
  jenisKelaminP?: number;
  hubunganKeluarga?: number;
  agama?: number;
  pendidikan?: number;
  pekerjaan?: number;
  kewarganegaraan?: number;
  tempatAsal?: number;
  jumlahL?: number;
  jumlahP?: number;
  keterangan?: number;
}

const FIELD_LABELS: Record<keyof ColumnMap, string> = {
  no: "Penanda Kepala (No)",
  rw: "RW Asal",
  rt: "RT Asal",
  nama: "Nama Warga",
  noKK: "No. KK",
  nik: "NIK",
  tempatLahir: "Tempat Lahir",
  tanggalLahir: "Tanggal Lahir",
  jenisKelamin: "Jenis Kelamin",
  jenisKelaminL: "Jenis Kelamin (L)",
  jenisKelaminP: "Jenis Kelamin (P)",
  hubunganKeluarga: "Hubungan Keluarga",
  agama: "Agama",
  pendidikan: "Pendidikan",
  pekerjaan: "Pekerjaan",
  kewarganegaraan: "Kewarganegaraan",
  tempatAsal: "Tempat Asal",
  jumlahL: "Jumlah Keluarga L",
  jumlahP: "Jumlah Keluarga P",
  keterangan: "Keterangan",
};

interface SimpleSheet {
  name: string;
  rowCount: number;
  columnCount: number;
  getCellValue: (rowNumber: number, colNumber: number) => ExcelJS.CellValue;
}

interface InternalWorkbookReaderMeta {
  workbookRels?: Array<{ Id?: string; Target?: string }>;
  model?: { sheets?: Array<{ id?: number; name?: string; rId?: string }> };
}

function decodeXmlEntities(text: string): string {
  return text
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'");
}

function extractZipTextEntries(
  buf: Buffer,
  targetNames: Set<string>
): Map<string, string> {
  const result = new Map<string, string>();

  // Cari End of Central Directory (signature 0x06054b50) dari akhir buffer
  let eocdOffset = -1;
  const minOffset = Math.max(0, buf.length - 65557);
  for (let i = buf.length - 22; i >= minOffset; i -= 1) {
    if (buf.readUInt32LE(i) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset < 0) {
    return result;
  }

  const totalEntries = buf.readUInt16LE(eocdOffset + 10);
  const cdOffset = buf.readUInt32LE(eocdOffset + 16);

  let pos = cdOffset;
  for (let i = 0; i < totalEntries && pos + 46 <= buf.length; i += 1) {
    if (buf.readUInt32LE(pos) !== 0x02014b50) {
      break;
    }
    const compressionMethod = buf.readUInt16LE(pos + 10);
    const compressedSize = buf.readUInt32LE(pos + 20);
    const nameLen = buf.readUInt16LE(pos + 28);
    const extraLen = buf.readUInt16LE(pos + 30);
    const commentLen = buf.readUInt16LE(pos + 32);
    const localHeaderOffset = buf.readUInt32LE(pos + 42);
    const entryName = buf
      .subarray(pos + 46, pos + 46 + nameLen)
      .toString("utf8")
      .replace(/\\/g, "/");

    if (targetNames.has(entryName) && localHeaderOffset + 30 <= buf.length) {
      const localNameLen = buf.readUInt16LE(localHeaderOffset + 26);
      const localExtraLen = buf.readUInt16LE(localHeaderOffset + 28);
      const dataStart = localHeaderOffset + 30 + localNameLen + localExtraLen;
      const slice = buf.subarray(dataStart, dataStart + compressedSize);
      if (compressionMethod === 0) {
        result.set(entryName, slice.toString("utf8"));
      } else if (compressionMethod === 8) {
        result.set(entryName, inflateRawSync(slice).toString("utf8"));
      }
    }

    pos += 46 + nameLen + extraLen + commentLen;
  }

  return result;
}

async function readSheetNameMapFromZip(
  filePath: string
): Promise<Map<string, string>> {
  const sheetNoToName = new Map<string, string>();
  try {
    const buf = await fs.readFile(filePath);
    const entries = extractZipTextEntries(
      buf,
      new Set(["xl/workbook.xml", "xl/_rels/workbook.xml.rels"])
    );
    const workbookXml = entries.get("xl/workbook.xml") ?? "";
    const relsXml = entries.get("xl/_rels/workbook.xml.rels") ?? "";

    const rIdToSheetNo = new Map<string, string>();
    const relTagRegex = /<Relationship\b([^>]+)\/?>/g;
    let relMatch: RegExpExecArray | null;
    while ((relMatch = relTagRegex.exec(relsXml)) !== null) {
      const attrs = relMatch[1];
      const idMatch = /\bId="([^"]+)"/.exec(attrs);
      const targetMatch = /\bTarget="([^"]+)"/.exec(attrs);
      if (!idMatch || !targetMatch) continue;
      const target = targetMatch[1].replace(/\\/g, "/");
      const sheetNoMatch = /worksheets\/sheet(\d+)\.xml$/i.exec(target);
      if (sheetNoMatch) {
        rIdToSheetNo.set(idMatch[1], sheetNoMatch[1]);
      }
    }

    const sheetTagRegex = /<sheet\b([^>]+)\/?>/g;
    let sheetMatch: RegExpExecArray | null;
    while ((sheetMatch = sheetTagRegex.exec(workbookXml)) !== null) {
      const attrs = sheetMatch[1];
      const nameMatch = /\bname="([^"]+)"/.exec(attrs);
      const rIdMatch = /\br:id="([^"]+)"/.exec(attrs);
      const sheetIdMatch = /\bsheetId="(\d+)"/.exec(attrs);
      if (!nameMatch) continue;
      const name = decodeXmlEntities(nameMatch[1]);
      const sheetNo =
        (rIdMatch ? rIdToSheetNo.get(rIdMatch[1]) : undefined) ??
        sheetIdMatch?.[1];
      if (sheetNo) {
        sheetNoToName.set(sheetNo, name);
      }
    }
  } catch {
    // Abaikan jika gagal membaca metadata zip; fallback memakai nama default
  }
  return sheetNoToName;
}

async function readWorkbookSheets(filePath: string): Promise<SimpleSheet[]> {
  try {
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.readFile(filePath);
    return workbook.worksheets.map((ws) => ({
      name: ws.name,
      rowCount: ws.rowCount,
      columnCount: ws.columnCount,
      getCellValue: (rowNumber: number, colNumber: number) =>
        ws.getRow(rowNumber).getCell(colNumber).value,
    }));
  } catch {
    // Fallback ke streaming WorkbookReader untuk file .xlsx yang memiliki relasi comments/vmlDrawing absolut
    // (bug diketahui pada exceljs v4.4.0 saat reconcile comments dari openpyxl/Excel rebuilt).
    const zipSheetNameMap = await readSheetNameMapFromZip(filePath);
    const reader = new ExcelJS.stream.xlsx.WorkbookReader(filePath, {
      worksheets: "emit",
      sharedStrings: "cache",
      styles: "ignore",
      hyperlinks: "ignore",
      entries: "ignore",
    });

    const rawSheets: Array<{
      rawName?: string;
      sheetNo: string;
      order: number;
      rows: Map<number, Map<number, ExcelJS.CellValue>>;
      maxRow: number;
      maxCol: number;
    }> = [];
    const readerMeta = reader as unknown as InternalWorkbookReaderMeta;

    let sheetIndex = 0;
    for await (const wsReader of reader) {
      sheetIndex += 1;
      const rows = new Map<number, Map<number, ExcelJS.CellValue>>();
      let maxRow = 0;
      let maxCol = 0;

      for await (const row of wsReader) {
        const rowNum = row.number;
        if (rowNum > maxRow) {
          maxRow = rowNum;
        }
        const colMap = new Map<number, ExcelJS.CellValue>();
        row.eachCell({ includeEmpty: false }, (cell, colNumber) => {
          colMap.set(colNumber, cell.value);
          if (colNumber > maxCol) {
            maxCol = colNumber;
          }
        });
        if (colMap.size > 0) {
          rows.set(rowNum, colMap);
        }
      }

      const wsMeta = wsReader as unknown as { id?: string | number; name?: string };
      rawSheets.push({
        rawName: wsMeta.name,
        sheetNo: String(wsMeta.id ?? sheetIndex),
        order: sheetIndex,
        rows,
        maxRow,
        maxCol,
      });
    }

    const rels = readerMeta.workbookRels ?? [];
    const modelSheets = readerMeta.model?.sheets ?? [];

    const sheets: SimpleSheet[] = rawSheets.map((item) => {
      const zipName = zipSheetNameMap.get(item.sheetNo);
      const rel = rels.find((r) => {
        const target = (r.Target ?? "").replace(/\\/g, "/");
        return (
          target === `worksheets/sheet${item.sheetNo}.xml` ||
          target === `/xl/worksheets/sheet${item.sheetNo}.xml` ||
          target.endsWith(`/sheet${item.sheetNo}.xml`)
        );
      });
      const matchedSheet = rel
        ? modelSheets.find((s) => s.rId === rel.Id)
        : modelSheets.find((s) => String(s.id) === item.sheetNo);
      const resolvedName =
        zipName || matchedSheet?.name || item.rawName || `Sheet${item.sheetNo}`;

      return {
        name: resolvedName,
        rowCount: item.maxRow,
        columnCount: item.maxCol,
        getCellValue: (rowNumber: number, colNumber: number) =>
          item.rows.get(rowNumber)?.get(colNumber) ?? null,
      };
    });

    return sheets;
  }
}

function detectMainHeader(ws: SimpleSheet): {
  headerRow: number;
  dataStartRow: number;
  map: ColumnMap;
  mappings: DetectedColumnMapping[];
} | null {
  const maxScan = Math.min(ws.rowCount, 20);
  const maxCols = Math.min(ws.columnCount, 30);

  for (let r = 1; r <= maxScan; r += 1) {
    const rowValues: string[] = [];
    for (let c = 1; c <= maxCols; c += 1) {
      rowValues.push(normalizeHeader(cellToString(ws.getCellValue(r, c))));
    }

    const hasNama = rowValues.some((v) => v === "nama" || v.startsWith("nama "));
    const hasNoKK = rowValues.some((v) => v === "no kk" || v === "nomor kk" || v === "nokk");
    const hasNik = rowValues.some(
      (v) => v === "no nik" || v === "nik" || v === "nomor nik"
    );

    if (!hasNama || !hasNoKK || !hasNik) {
      continue;
    }

    // Cek apakah baris berikutnya adalah sub-header dua tingkat (mis. L / P)
    let isTwoTier = false;
    if (r + 1 <= ws.rowCount) {
      const nextVals: string[] = [];
      for (let c = 1; c <= maxCols; c += 1) {
        nextVals.push(
          normalizeHeader(cellToString(ws.getCellValue(r + 1, c)))
        );
      }
      const nextHasSub = nextVals.some(
        (v) => v === "l" || v === "p" || v === "lk" || v === "pr"
      );
      const nextNamaIdx = rowValues.findIndex(
        (v) => v === "nama" || v.startsWith("nama ")
      );
      const nextNamaCell = nextNamaIdx >= 0 ? nextVals[nextNamaIdx] : "";
      if (nextHasSub && (!nextNamaCell || nextNamaCell === "nama")) {
        isTwoTier = true;
      }
    }

    const map: ColumnMap = {};
    const mappings: DetectedColumnMapping[] = [];

    const setField = (
      field: keyof ColumnMap,
      colIndex: number,
      headerText: string
    ) => {
      if (map[field] === undefined) {
        map[field] = colIndex;
        mappings.push({
          field,
          label: FIELD_LABELS[field],
          headerText,
          columnIndex: colIndex,
        });
      }
    };

    let lastMergedTop = "";
    for (let c = 1; c <= maxCols; c += 1) {
      const rawTop = normalizeSpace(cellToString(ws.getCellValue(r, c)));
      const subRaw = isTwoTier
        ? normalizeSpace(cellToString(ws.getCellValue(r + 1, c)))
        : "";
      let topRaw = rawTop;
      if (rawTop) {
        lastMergedTop = subRaw ? rawTop : "";
      } else if (isTwoTier && subRaw && lastMergedTop) {
        // Carry over teks sel merge baris atas saat membaca lewat streaming WorkbookReader
        topRaw = lastMergedTop;
      } else {
        lastMergedTop = "";
      }
      const combinedRaw =
        subRaw && subRaw.toLowerCase() !== topRaw.toLowerCase()
          ? `${topRaw} ${subRaw}`.trim()
          : topRaw || subRaw;
      const norm = normalizeHeader(combinedRaw);
      const subNorm = normalizeHeader(subRaw);

      if (!norm) {
        continue;
      }

      if (norm === "no" || norm === "nomor") {
        setField("no", c, combinedRaw);
      } else if (norm === "rw") {
        setField("rw", c, combinedRaw);
      } else if (norm === "rt") {
        setField("rt", c, combinedRaw);
      } else if (norm === "nama" || norm === "nama lengkap" || norm === "nama warga") {
        setField("nama", c, combinedRaw);
      } else if (norm === "no kk" || norm === "nomor kk" || norm === "nokk") {
        setField("noKK", c, combinedRaw);
      } else if (norm === "no nik" || norm === "nik" || norm === "nomor nik") {
        setField("nik", c, combinedRaw);
      } else if (norm.includes("tempat lahir") || norm === "tmp lahir") {
        setField("tempatLahir", c, combinedRaw);
      } else if (norm.includes("tgl lahir") || norm.includes("tanggal lahir")) {
        setField("tanggalLahir", c, combinedRaw);
      } else if (norm.includes("jenis kelamin") || norm === "jk") {
        if (isTwoTier && (subNorm === "l" || subNorm === "lk")) {
          setField("jenisKelaminL", c, combinedRaw);
        } else if (isTwoTier && (subNorm === "p" || subNorm === "pr")) {
          setField("jenisKelaminP", c, combinedRaw);
        } else {
          setField("jenisKelamin", c, combinedRaw);
        }
      } else if (
        norm.includes("hub kel") ||
        norm.includes("hubungan") ||
        norm === "shdk"
      ) {
        setField("hubunganKeluarga", c, combinedRaw);
      } else if (norm === "agama") {
        setField("agama", c, combinedRaw);
      } else if (norm.includes("pendidikan")) {
        setField("pendidikan", c, combinedRaw);
      } else if (norm.includes("pekerjaan")) {
        setField("pekerjaan", c, combinedRaw);
      } else if (norm.includes("kewarganegaraan") || norm === "wn") {
        setField("kewarganegaraan", c, combinedRaw);
      } else if (norm.includes("tempat asal") || norm === "asal") {
        setField("tempatAsal", c, combinedRaw);
      } else if (
        (norm.includes("jumlah") && norm.endsWith(" l")) ||
        norm === "jumlah keluarga l" ||
        norm === "jml l"
      ) {
        setField("jumlahL", c, combinedRaw);
      } else if (
        (norm.includes("jumlah") && norm.endsWith(" p")) ||
        norm === "jumlah keluarga p" ||
        norm === "jml p"
      ) {
        setField("jumlahP", c, combinedRaw);
      } else if (norm === "keterangan" || norm === "catatan") {
        setField("keterangan", c, combinedRaw);
      }
    }

    if (map.nama && map.noKK && map.nik) {
      return {
        headerRow: r,
        dataStartRow: isTwoTier ? r + 2 : r + 1,
        map,
        mappings,
      };
    }
  }

  return null;
}

function parseVerifikasiSheet(
  ws: SimpleSheet
): ParsedStagedGroup[] {
  const maxScan = Math.min(ws.rowCount, 15);
  const maxCols = Math.min(ws.columnCount, 15);

  let headerRow = -1;
  let colNama: number | undefined;
  let colNoKK: number | undefined;
  let colRtRw: number | undefined;
  let colRt: number | undefined;
  let colRw: number | undefined;
  let colStatus: number | undefined;
  let colCatatan: number | undefined;

  for (let r = 1; r <= maxScan; r += 1) {
    let foundNama: number | undefined;
    let foundKK: number | undefined;
    let foundRtRw: number | undefined;
    let foundRt: number | undefined;
    let foundRw: number | undefined;
    let foundStatus: number | undefined;
    let foundCatatan: number | undefined;

    for (let c = 1; c <= maxCols; c += 1) {
      const norm = normalizeHeader(cellToString(ws.getCellValue(r, c)));
      if (norm.includes("nama")) {
        foundNama = c;
      } else if (norm === "no kk" || norm === "nomor kk" || norm === "nokk") {
        foundKK = c;
      } else if (norm.includes("rt") && norm.includes("rw")) {
        foundRtRw = c;
      } else if (norm === "rt") {
        foundRt = c;
      } else if (norm === "rw") {
        foundRw = c;
      } else if (norm === "status") {
        foundStatus = c;
      } else if (norm.includes("catatan") || norm.includes("keterangan")) {
        foundCatatan = c;
      }
    }

    if (foundNama && foundKK) {
      headerRow = r;
      colNama = foundNama;
      colNoKK = foundKK;
      colRtRw = foundRtRw;
      colRt = foundRt;
      colRw = foundRw;
      colStatus = foundStatus;
      colCatatan = foundCatatan;
      break;
    }
  }

  if (headerRow < 0 || !colNama || !colNoKK) {
    return [];
  }

  const results: ParsedStagedGroup[] = [];
  for (let r = headerRow + 1; r <= ws.rowCount; r += 1) {
    const nama = normalizeSpace(cellToString(ws.getCellValue(r, colNama)));
    const noKKRaw = normalizeSpace(cellToString(ws.getCellValue(r, colNoKK)));
    const rtRwRaw = colRtRw
      ? normalizeSpace(cellToString(ws.getCellValue(r, colRtRw)))
      : "";
    const rtSepRaw = colRt
      ? normalizeSpace(cellToString(ws.getCellValue(r, colRt)))
      : "";
    const rwSepRaw = colRw
      ? normalizeSpace(cellToString(ws.getCellValue(r, colRw)))
      : "";
    const statusRaw = colStatus
      ? normalizeSpace(cellToString(ws.getCellValue(r, colStatus)))
      : "";
    const catatanRaw = colCatatan
      ? normalizeSpace(cellToString(ws.getCellValue(r, colCatatan)))
      : "";

    if (!nama && !noKKRaw) {
      continue;
    }

    const errors: string[] = [];
    const warnings: string[] = [
      "Data dari sheet Verifikasi: disimpan sebagai LUAR_WILAYAH dan tidak otomatis menjadi warga.",
    ];

    if (!nama) {
      errors.push(`Baris ${r}: Nama kepala keluarga kosong.`);
    }

    const kkParsed = parse16DigitId(noKKRaw, "No. KK");
    if (kkParsed.error) {
      errors.push(`Baris ${r}: ${kkParsed.error}`);
    }

    let rtAsal: string | null = normalizeRtRw(rtSepRaw);
    let rwAsal: string | null = normalizeRtRw(rwSepRaw);
    if (rtRwRaw && (!rtAsal || !rwAsal)) {
      const parts = rtRwRaw.split(/[/-]/).map((p) => p.trim());
      if (parts.length >= 2) {
        rtAsal = normalizeRtRw(parts[0]);
        rwAsal = normalizeRtRw(parts[1]);
      }
    }

    const combinedCatatan = [statusRaw, catatanRaw]
      .filter((s) => s.length > 0)
      .join(" — ");

    results.push({
      sourceType: "VERIFIKASI",
      sheetName: ws.name,
      nomorBarisMulai: r,
      noKK: kkParsed.value,
      namaKepalaKeluarga: nama || "(Tanpa nama)",
      rtAsal,
      rwAsal,
      statusWilayah: "LUAR_WILAYAH",
      catatan: combinedCatatan || "Luar wilayah (sheet Verifikasi)",
      expectedL: null,
      expectedP: null,
      anggota: [],
      warnings,
      errors,
    });
  }

  return results;
}

export async function parseKkWorkbookFromFile(
  filePath: string,
  targetOrg: { rtKode: string; rwKode: string | null }
): Promise<ParsedWorkbookResult> {
  const worksheets = await readWorkbookSheets(filePath);

  if (worksheets.length === 0) {
    throw new Error("File Excel tidak memiliki sheet yang dapat dibaca.");
  }

  const ignoredSheets = new Set([
    "rekap",
    "catatan rekonstruksi",
    "petunjuk",
    "verifikasi",
  ]);

  // Prioritaskan sheet bernama KK atau Sheet1, lalu scan sheet lainnya
  const preferredOrder = [...worksheets].sort((a, b) => {
    const score = (name: string) => {
      const low = name.trim().toLowerCase();
      if (low === "kk") return 0;
      if (low === "sheet1") return 1;
      if (ignoredSheets.has(low)) return 99;
      return 10;
    };
    return score(a.name) - score(b.name);
  });

  let mainSheet: SimpleSheet | null = null;
  let detected: ReturnType<typeof detectMainHeader> = null;

  for (const ws of preferredOrder) {
    if (ignoredSheets.has(ws.name.trim().toLowerCase())) {
      continue;
    }
    const result = detectMainHeader(ws);
    if (result) {
      mainSheet = ws;
      detected = result;
      break;
    }
  }

  if (!mainSheet || !detected) {
    throw new Error(
      "Header kolom wajib (Nama, No. KK, No. NIK) tidak ditemukan pada file Excel."
    );
  }

  const { map, dataStartRow, headerRow, mappings } = detected;
  const groups: ParsedStagedGroup[] = [];
  let currentGroup: ParsedStagedGroup | null = null;

  const targetRtNum = numericRtRw(targetOrg.rtKode);
  const targetRwNum = numericRtRw(targetOrg.rwKode);

  for (let r = dataStartRow; r <= mainSheet.rowCount; r += 1) {
    const noVal = map.no
      ? normalizeSpace(cellToString(mainSheet.getCellValue(r, map.no)))
      : "";
    const rwRaw = map.rw
      ? normalizeSpace(cellToString(mainSheet.getCellValue(r, map.rw)))
      : "";
    const rtRaw = map.rt
      ? normalizeSpace(cellToString(mainSheet.getCellValue(r, map.rt)))
      : "";
    const nama = map.nama
      ? normalizeSpace(cellToString(mainSheet.getCellValue(r, map.nama)))
      : "";
    const noKKRaw = map.noKK
      ? normalizeSpace(cellToString(mainSheet.getCellValue(r, map.noKK)))
      : "";
    const nikRaw = map.nik
      ? normalizeSpace(cellToString(mainSheet.getCellValue(r, map.nik)))
      : "";
    const tempatLahir = map.tempatLahir
      ? normalizeSpace(cellToString(mainSheet.getCellValue(r, map.tempatLahir))) || null
      : null;
    const tglCell = map.tanggalLahir
      ? mainSheet.getCellValue(r, map.tanggalLahir)
      : null;
    const hubunganKeluarga = map.hubunganKeluarga
      ? normalizeSpace(cellToString(mainSheet.getCellValue(r, map.hubunganKeluarga))) ||
        null
      : null;
    const agamaRaw = map.agama
      ? normalizeSpace(cellToString(mainSheet.getCellValue(r, map.agama)))
      : "";
    const pendidikan = map.pendidikan
      ? normalizeSpace(cellToString(mainSheet.getCellValue(r, map.pendidikan))) || null
      : null;
    const pekerjaan = map.pekerjaan
      ? normalizeSpace(cellToString(mainSheet.getCellValue(r, map.pekerjaan))) || null
      : null;
    const kewarganegaraanRaw = map.kewarganegaraan
      ? normalizeSpace(cellToString(mainSheet.getCellValue(r, map.kewarganegaraan)))
      : "";
    const tempatAsal = map.tempatAsal
      ? normalizeSpace(cellToString(mainSheet.getCellValue(r, map.tempatAsal))) || null
      : null;
    const jumlahLRaw = map.jumlahL
      ? normalizeSpace(cellToString(mainSheet.getCellValue(r, map.jumlahL)))
      : "";
    const jumlahPRaw = map.jumlahP
      ? normalizeSpace(cellToString(mainSheet.getCellValue(r, map.jumlahP)))
      : "";
    const keterangan = map.keterangan
      ? normalizeSpace(cellToString(mainSheet.getCellValue(r, map.keterangan))) || null
      : null;

    // Abaikan baris kosong atau baris ringkasan TOTAL
    if (!noVal && !nama && !noKKRaw && !nikRaw) {
      continue;
    }
    const upperNama = nama.toUpperCase();
    if (
      !noKKRaw &&
      !nikRaw &&
      (upperNama === "TOTAL" || upperNama === "JUMLAH")
    ) {
      continue;
    }

    // Parse jenis kelamin (mendukung 1 kolom atau 2 kolom L/P)
    let jenisKelamin: JenisKelamin | null = null;
    if (map.jenisKelamin) {
      jenisKelamin = parseGenderValue(
        cellToString(mainSheet.getCellValue(r, map.jenisKelamin))
      );
    } else {
      const valL = map.jenisKelaminL
        ? normalizeSpace(cellToString(mainSheet.getCellValue(r, map.jenisKelaminL)))
        : "";
      const valP = map.jenisKelaminP
        ? normalizeSpace(cellToString(mainSheet.getCellValue(r, map.jenisKelaminP)))
        : "";
      if (valL && valL !== "0" && valL !== "-") {
        jenisKelamin = "L";
      } else if (valP && valP !== "0" && valP !== "-") {
        jenisKelamin = "P";
      }
    }

    const rowErrors: string[] = [];
    const rowWarnings: string[] = [];

    const kkParsed = parse16DigitId(noKKRaw, "No. KK");
    if (kkParsed.error) {
      rowErrors.push(`Baris ${r}: ${kkParsed.error}`);
    }

    const nikParsed = parse16DigitId(nikRaw, "NIK");
    if (nikParsed.error) {
      rowErrors.push(`Baris ${r}: ${nikParsed.error}`);
    } else if (!nikParsed.value) {
      rowWarnings.push(`Baris ${r}: NIK kosong (data sebagian).`);
    }

    const dateParsed = parseDateValue(tglCell);
    if (dateParsed.invalid) {
      rowErrors.push(`Baris ${r}: Tanggal lahir tidak valid.`);
    }

    if (!nama) {
      rowErrors.push(`Baris ${r}: Nama warga kosong.`);
    }
    if (!jenisKelamin) {
      rowWarnings.push(`Baris ${r}: Jenis kelamin kosong.`);
    }
    const agama = parseAgama(agamaRaw);
    if (!agama || !pendidikan || !pekerjaan) {
      rowWarnings.push(
        `Baris ${r}: Sebagian kolom agama/pendidikan/pekerjaan kosong.`
      );
    }

    const isHeadRow =
      Boolean(noVal && /^\d+$/.test(noVal)) || isKepalaHubungan(hubunganKeluarga);

    const sameAsCurrentKK =
      currentGroup !== null &&
      kkParsed.value !== null &&
      currentGroup.noKK !== null &&
      kkParsed.value === currentGroup.noKK;

    const startsNewGroup =
      currentGroup === null ||
      (isHeadRow && !sameAsCurrentKK) ||
      (kkParsed.value !== null && !sameAsCurrentKK) ||
      (isHeadRow && sameAsCurrentKK && currentGroup.anggota.length > 0 && currentGroup.anggota.some((a) => a.isKepala));

    // Jika anggota muncul sebelum kepala keluarga pertama
    if (currentGroup === null && !isHeadRow && !kkParsed.value) {
      const orphanGroup: ParsedStagedGroup = {
        sourceType: "KK",
        sheetName: mainSheet.name,
        nomorBarisMulai: r,
        noKK: null,
        namaKepalaKeluarga: nama || "(Tanpa kepala keluarga)",
        rtAsal: normalizeRtRw(rtRaw),
        rwAsal: normalizeRtRw(rwRaw),
        statusWilayah: "PERLU_VERIFIKASI",
        catatan: keterangan,
        expectedL: null,
        expectedP: null,
        anggota: [],
        warnings: [],
        errors: [
          `Baris ${r}: Baris anggota muncul sebelum ada kepala keluarga / No. KK.`,
        ],
      };
      groups.push(orphanGroup);
      continue;
    }

    if (!currentGroup || startsNewGroup) {
      const rtAsal = normalizeRtRw(rtRaw);
      const rwAsal = normalizeRtRw(rwRaw);

      const rtNum = numericRtRw(rtAsal);
      const rwNum = numericRtRw(rwAsal);
      const isOutsideTarget =
        (rtNum !== null && targetRtNum !== null && rtNum !== targetRtNum) ||
        (rwNum !== null && targetRwNum !== null && rwNum !== targetRwNum);

      const expectedL =
        jumlahLRaw && /^\d+$/.test(jumlahLRaw)
          ? Number.parseInt(jumlahLRaw, 10)
          : null;
      const expectedP =
        jumlahPRaw && /^\d+$/.test(jumlahPRaw)
          ? Number.parseInt(jumlahPRaw, 10)
          : null;

      const groupWarnings: string[] = [];
      if (isOutsideTarget) {
        groupWarnings.push(
          `Alamat KK asal (RT ${rtAsal ?? "-"}/RW ${rwAsal ?? "-"}) berada di luar wilayah RT ${targetOrg.rtKode}/RW ${targetOrg.rwKode ?? "-"}.`
        );
      }

      currentGroup = {
        sourceType: "KK",
        sheetName: mainSheet.name,
        nomorBarisMulai: r,
        noKK: kkParsed.value,
        namaKepalaKeluarga: nama || "(Tanpa nama)",
        rtAsal,
        rwAsal,
        statusWilayah: isOutsideTarget ? "PERLU_VERIFIKASI" : "DALAM_WILAYAH",
        catatan: keterangan,
        expectedL,
        expectedP,
        anggota: [],
        warnings: groupWarnings,
        errors: [],
      };
      groups.push(currentGroup);
    }

    const member: ParsedWargaStaging = {
      nomorBaris: r,
      nama,
      nik: nikParsed.value,
      jenisKelamin,
      tempatLahir,
      tanggalLahir: dateParsed.iso,
      agama,
      pendidikan,
      pekerjaan,
      kewarganegaraan: parseKewarganegaraan(kewarganegaraanRaw),
      hubunganKeluarga:
        hubunganKeluarga ?? (isHeadRow ? "Kepala Keluarga" : null),
      tempatAsal,
      isKepala: isHeadRow,
      warnings: rowWarnings,
      errors: rowErrors,
    };

    currentGroup.anggota.push(member);
    if (isHeadRow && nama) {
      currentGroup.namaKepalaKeluarga = nama;
    }
    currentGroup.errors.push(...rowErrors);
    currentGroup.warnings.push(...rowWarnings);
  }

  // Validasi tingkat grup KK
  for (const group of groups) {
    if (group.sourceType !== "KK") {
      continue;
    }

    if (group.anggota.length === 0) {
      group.errors.push("KK tidak memiliki anggota.");
      continue;
    }

    const headCount = group.anggota.filter((member) => member.isKepala).length;
    if (headCount > 1) {
      group.errors.push(
        `Terdapat ${headCount} kepala keluarga dalam satu KK. Periksa kolom No dan Hubungan Keluarga.`
      );
    }

    if (group.expectedL !== null && group.expectedP !== null) {
      const expectedTotal = group.expectedL + group.expectedP;
      if (expectedTotal !== group.anggota.length) {
        group.warnings.push(
          `Jumlah anggota (${group.anggota.length}) tidak cocok dengan kolom L+P (${expectedTotal}).`
        );
      }
    }
  }

  // Parse sheet Verifikasi jika ada
  const verifikasiSheet =
    worksheets.find(
      (ws) => ws.name.trim().toLowerCase() === "verifikasi"
    ) ?? null;

  if (verifikasiSheet) {
    const verifikasiGroups = parseVerifikasiSheet(verifikasiSheet);
    groups.push(...verifikasiGroups);
  }

  // Deteksi duplikat No. KK dan NIK di dalam batch
  const seenNoKK = new Map<string, number>();
  const seenNik = new Map<string, number>();

  for (const group of groups) {
    if (group.noKK) {
      const firstRow = seenNoKK.get(group.noKK);
      if (firstRow !== undefined) {
        group.errors.push(
          `No. KK duplikat di dalam file (sama dengan grup baris ${firstRow}).`
        );
      } else {
        seenNoKK.set(group.noKK, group.nomorBarisMulai);
      }
    }

    for (const member of group.anggota) {
      if (member.nik) {
        const firstRow = seenNik.get(member.nik);
        if (firstRow !== undefined) {
          const msg = `Baris ${member.nomorBaris}: NIK duplikat di dalam file (sama dengan baris ${firstRow}).`;
          member.errors.push(msg);
          group.errors.push(msg);
        } else {
          seenNik.set(member.nik, member.nomorBaris);
        }
      }
    }
  }

  return {
    mainSheetName: mainSheet.name,
    verifikasiSheetName: verifikasiSheet?.name ?? null,
    headerRowNumber: headerRow,
    columnMappings: mappings,
    groups,
  };
}
