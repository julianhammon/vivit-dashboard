// A short code for a course, shown on chips and rows: "Chemistry" -> "CHM".

const KNOWN: Record<string, string> = {
  algebra: "ALG",
  geometry: "GEO",
  precalculus: "PRE",
  "pre-calculus": "PRE",
  calculus: "CAL",
  statistics: "STA",
  math: "MTH",
  mathematics: "MTH",
  biology: "BIO",
  chemistry: "CHM",
  physics: "PHY",
  science: "SCI",
  anatomy: "ANA",
  english: "ENG",
  literature: "LIT",
  writing: "WRI",
  history: "HIS",
  government: "GOV",
  economics: "ECO",
  psychology: "PSY",
  sociology: "SOC",
  spanish: "SPA",
  french: "FRE",
  german: "GER",
  chinese: "CHN",
  latin: "LAT",
  computer: "CS",
  programming: "CS",
  art: "ART",
  music: "MUS",
  band: "BND",
  choir: "CHR",
  theater: "THR",
  health: "HLT",
  pe: "PE",
  fitness: "PE",
};

// Words that describe a course rather than name it.
const SKIP = new Set(["ap", "ib", "honors", "honours", "intro", "introduction", "to", "the", "of", "and", "us", "u.s.", "world", "advanced", "general"]);

export function courseCode(name: string): string {
  const words = name
    .toLowerCase()
    .split(/[\s/&,]+/)
    .filter(Boolean);

  for (const word of words) {
    if (KNOWN[word]) return KNOWN[word];
  }
  const main = words.find((w) => !SKIP.has(w) && /[a-z]/.test(w)) ?? words[0] ?? "";
  const letters = main.replace(/[^a-z]/g, "");
  return (letters.slice(0, 3) || "CRS").toUpperCase();
}

/** Makes `code` unique among `taken` by adding a digit: BIO, BIO2, BIO3. */
export function uniqueCode(code: string, taken: Iterable<string>): string {
  const used = new Set([...taken].map((c) => c.toUpperCase()));
  if (!used.has(code)) return code;
  for (let i = 2; i < 10; i += 1) {
    const candidate = `${code.slice(0, 3)}${i}`;
    if (!used.has(candidate)) return candidate;
  }
  return code;
}
