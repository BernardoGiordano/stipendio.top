#!/usr/bin/env python3
from __future__ import annotations

"""
Converts the MEF "Addizionale Comunale IRPEF" CSV into a TypeScript file
matching the `AddizionaleComunale` type, keyed by CODICE_CATASTALE.

Output format (TypeScript):
  { n: string; p: string; r: string; a: number; e?: number }
  | { n: string; p: string; r: string; s: Array<{ l: number; a: number }>; e?: number }
  A flat rate of 0 marks a comune that does not apply the addizionale.
  Either entry can also have:
    es   general income limit, excluding the limit itself
    el   income limit that applies only when all income comes from employment,
         assimilated income or pensions (els excludes the limit itself)
    ef   Array<{ m: minimum children, l: income limit, i: increase per extra child }>

Usage:
  # Generate a new .ts from a CSV:
  python convert_addizionali_comunali.py Add_comunale_irpef2025.csv -o 2025.comunali.ts

  # Update an existing .ts with new data from a CSV (rolling update):
  python convert_addizionali_comunali.py Add_comunale_irpef2026.csv --update 2025.comunali.ts -o 2026.comunali.ts
"""

import argparse
import csv
import json
import math
import re
import sys
from collections.abc import Iterable
from pathlib import Path


# ---------------------------------------------------------------------------
# Province -> Region mapping
# Two-letter custom region codes used as keys in ADDIZIONALI_REGIONALI
# ---------------------------------------------------------------------------

PROVINCIA_TO_REGIONE: dict[str, str] = {
    # Abruzzo (AB)
    "AQ": "AB", "CH": "AB", "PE": "AB", "TE": "AB",
    # Basilicata (BA)
    "MT": "BA", "PZ": "BA",
    # Calabria (CL)
    "CS": "CL", "CZ": "CL", "KR": "CL", "RC": "CL", "VV": "CL",
    # Campania (CM)
    "AV": "CM", "BN": "CM", "CE": "CM", "NA": "CM", "SA": "CM",
    # Emilia-Romagna (ER)
    "BO": "ER", "FC": "ER", "FE": "ER",
    "MO": "ER", "PC": "ER", "PR": "ER",
    "RA": "ER", "RE": "ER", "RN": "ER",
    # Friuli Venezia Giulia (FV)
    "GO": "FV", "PN": "FV", "TS": "FV", "UD": "FV",
    # Lazio (LA)
    "FR": "LA", "LT": "LA", "RI": "LA", "RM": "LA", "VT": "LA",
    # Liguria (LI)
    "GE": "LI", "IM": "LI", "SP": "LI", "SV": "LI",
    # Lombardia (LO)
    "BG": "LO", "BS": "LO", "CO": "LO", "CR": "LO",
    "LC": "LO", "LO": "LO", "MB": "LO", "MI": "LO",
    "MN": "LO", "PV": "LO", "SO": "LO", "VA": "LO",
    # Marche (MA)
    "AN": "MA", "AP": "MA", "FM": "MA", "MC": "MA", "PU": "MA",
    # Molise (MO)
    "CB": "MO", "IS": "MO",
    # Piemonte (PI)
    "AL": "PI", "AT": "PI", "BI": "PI", "CN": "PI",
    "NO": "PI", "TO": "PI", "VB": "PI", "VC": "PI",
    # Puglia (PU)
    "BA": "PU", "BR": "PU", "BT": "PU", "FG": "PU",
    "LE": "PU", "TA": "PU",
    # Sardegna (SA)
    "CA": "SA", "NU": "SA", "OG": "SA", "OR": "SA", "OT": "SA",
    "SS": "SA", "SU": "SA", "VS": "SA",
    # Sicilia (SI)
    "AG": "SI", "CL": "SI", "CT": "SI", "EN": "SI",
    "ME": "SI", "PA": "SI", "RG": "SI", "SR": "SI", "TP": "SI",
    # Toscana (TO)
    "AR": "TO", "FI": "TO", "GR": "TO", "LI": "TO",
    "LU": "TO", "MS": "TO", "PI": "TO", "PO": "TO",
    "PT": "TO", "SI": "TO",
    # Trentino-Alto Adige - Province autonome
    "TN": "TN", "BZ": "BZ",
    # Umbria (UM)
    "PG": "UM", "TR": "UM",
    # Valle d'Aosta (VA)
    "AO": "VA",
    # Veneto (VE)
    "BL": "VE", "PD": "VE", "RO": "VE", "TV": "VE",
    "VE": "VE", "VI": "VE", "VR": "VE",
}


# ---------------------------------------------------------------------------
# Parsing helpers
# ---------------------------------------------------------------------------

def parse_rate(raw: str) -> float | None:
    """Parse a comma-decimal rate string into a float (as a ratio, not %).
    Returns None if the value represents "no data".
    Examples: ",8" -> 0.008, "0,8" -> 0.008, "0*" -> None, "" -> None
    """
    raw = raw.strip()
    if not raw or raw == "0*":
        return None
    # Prepend "0" when the value starts with comma, e.g. ",8" -> "0,8"
    if raw.startswith(","):
        raw = "0" + raw
    return round(float(raw.replace(",", ".")) / 100, 6)


def parse_amount(raw: str) -> float:
    """Parse an Italian-formatted amount such as "28.000,00" into a float."""
    amount_str = raw.strip().rstrip(".")
    # Drop repeated cents: "28.000,00,00" -> "28.000,00"
    amount_str = re.sub(r"([.,]\d{2})(?:[.,]\d{2})+$", r"\1", amount_str)
    # Normalize Italian number format to float:
    # "28.000,00" -> 28000.00  (dots = thousands, comma = decimal)
    # "10000.00"  -> 10000.00  (no thousands sep, dot = decimal)
    # "8.500"     -> 8500      (dot as thousands, no decimal - Italian format)
    # "12.000.00" -> 12000.00  (dots as thousands, missing comma - MEF typo)
    if "," in amount_str:
        amount_str = amount_str.replace(".", "").replace(",", ".")
    elif amount_str.count(".") == 1:
        # Single dot: check if it's a thousands separator (digits after dot are
        # exactly 3, e.g. "8.500") vs a decimal (e.g. "10000.00")
        parts = amount_str.split(".")
        if len(parts[1]) == 3:
            amount_str = amount_str.replace(".", "")
    if amount_str.count(".") > 1:
        # Multiple dots: last dot is decimal, others are thousands
        # e.g. "10.000.00" -> "10000.00" (MEF typo for "10.000,00")
        # or after comma normalization: "10,000,00" -> "10.000.00" -> "10000.00"
        last_dot = amount_str.rfind(".")
        integer_part = amount_str[:last_dot].replace(".", "")
        decimal_part = amount_str[last_dot:]
        amount_str = integer_part + decimal_part
    # Strip any trailing dots left over
    amount_str = amount_str.rstrip(".")
    return float(amount_str)


AMOUNT_PATTERN = r"\d[\d.,]*\d|\d"


def normalize_fascia(fascia: str) -> str:
    """Lowercase a FASCIA text and strip the noise around its amounts."""
    text = fascia.lower().replace("€", " ").replace("euro", " ")
    text = re.sub(r"^(?:\s*applicabile\s+a\b)+", "", text)
    # Rejoin amounts split by stray spaces: "15.000 ,00" -> "15.000,00"
    text = re.sub(r"(\d)\s*([.,])\s*(\d)", r"\1\2\3", text)
    # "0.00 - 15000.00" -> "0.00 a 15000.00"
    text = re.sub(r"(\d)\s*-\s*(?=\d)", r"\1 a ", text)
    # "oltre a X" and "superiore a X" open a bracket, unlike "fino a X"
    return re.sub(r"\b(?:oltre|superior[ei]|maggior[ei])\s+a[dl]?\b", "oltre", text)


def parse_bracket_limit(fascia: str) -> float | None:
    """Upper bound of a scaglione, or None when the bracket is open-ended.

    The bound is the largest amount after "fino", "sino", "entro", "a", "ad", "al", "ed", or
    after an "e" between two amounts:
      "fino a € 15.000,00", "da 0 a 15.000,00", "da euro 15.000,01 a euro 28.000,00",
      "oltre euro 28.000,00 fino a euro 50.000,00", "tra euro 15.000,01 ed euro 28.000,00",
      "tra € 15.000,01 e € 28.000,00"
    Texts such as "oltre euro 50.000,00" or "da euro 75.000,01" have no upper bound.
    """
    text = normalize_fascia(fascia)
    amounts = re.findall(
        rf"(?:\b(?:fino|sino|entro|a|ad|al|ed)\b[\s.]*|\d\s+e\s+)({AMOUNT_PATTERN})", text
    )
    return max((parse_amount(a) for a in amounts), default=None)


def parse_bracket_start(fascia: str) -> float | None:
    """Lower bound of a scaglione: the first amount after "da", "oltre" or "tra".

    A text can also open with the bound itself, as in "15000.01 a 28000.00".
    """
    text = normalize_fascia(fascia)
    m = re.search(
        rf"^\s*({AMOUNT_PATTERN})\s+ad?\s+\d|\b(?:da|oltre|tra)\b(?:\s+[ai]\b)?[\s.]*({AMOUNT_PATTERN})",
        text,
    )
    return parse_amount(m.group(1) or m.group(2)) if m else None


def fill_repeated_limits(codice: str, scaglioni: list[dict]) -> None:
    """Repair a bracket whose text repeats the previous bracket (a MEF typo).

    The next bracket's lower bound tells where the repeated bracket really ends.
    """
    for prev, cur, nxt in zip(scaglioni, scaglioni[1:], scaglioni[2:]):
        start = nxt["start"]
        if cur["l"] is None or cur["l"] != prev["l"] or start is None:
            continue
        limite = math.floor(start)
        if limite <= cur["l"]:
            continue
        print(
            f"Warning: {codice} repeats limit {cur['l']:g}, using {limite} from the next bracket",
            file=sys.stderr,
        )
        cur["l"] = limite


def is_exemption_fascia(fascia: str) -> bool:
    """Check if a FASCIA description describes an exemption."""
    return "esenzione" in fascia.lower()


# Match the whole description so additional eligibility requirements require review.
GENERAL_EXEMPTION = re.compile(
    r"esenzione per "
    r"(?:(?:(?:(?:tutti )?i contribuenti (?:con|che abbiano)|soggetti con) (?:un )?)?"
    r"reddit[oi](?: complessiv[oi])?(?: annu[oi])?(?: imponibil[ei])?(?: determinat[oi])?"
    r"(?: (?:ai fini )?irpef)?(?:, ai sensi dell['’]art\. 8 del d\.p\.r\. n\. 917/1986 \(tuir\),)? )?"
    r"(?:(fino|sino|non superior[ei]|inferior[ei](?:(?: o |/)ugual[ei])?|pari o inferior[ei]) ad? )?"
    rf"({AMOUNT_PATTERN})(?: annui)?"
)

DEPENDENT_CHILD_EXEMPTION = re.compile(
    r"esenzione per (?:per )?(?:(?:le )?famiglie|nuclei familiari) "
    r"con reddito complessivo imponibile non superiore ad? "
    rf"({AMOUNT_PATTERN}),? ed aventi fiscalmente a carico (tre(?: o più)?|3|quattro|4) figli,? "
    rf"con (?:l')?innalzamento di ({AMOUNT_PATTERN}) per ogni figlio a carico "
    r"(oltre il terzo|oltre il quarto|a partire dal quarto)"
    r"(?: a partire dall['’]anno \d{4})?"
    r"(?: \(art\.[^()]*\))?"
)

# Exemptions for taxpayers whose income comes only from employment, assimilated income or
# pensions. Lines for other categories or with further requirements stay unhandled.
EMPLOYMENT_INCOME = re.compile(
    r"lavoro dipendente|lavoratori dipendenti|lavoro o pensione|certificati da cud"
)
ASSIMILATED_INCOME = re.compile(r"assimilat[oi] (?:al|a|a quell[oi] di) lavoro dipendente")
EMPLOYMENT_REQUIREMENTS = re.compile(
    r"figli|famigli|nucle|isee|handicap|disabil|invalid|ultrasessant|anzian|giovan|studen"
    r"|\bet[aà]\b|residen|stagional|apprendist|tempo determinato|disoccupazion"
    r"|cassa.integrazione|mobilit"
    r"|intero anno|partita iva|divers[oi] da|altri redditi|restanti"
)
EMPLOYMENT_LIMIT = re.compile(
    r"\b(non superior[ei]|inferior[ei] o ugual[ei]|pari o inferior[ei]|inferior[ei]"
    r"|al di sotto|fino|sino|pari|soglia di esenzione)"
    r"(?: ad?| di| alla soglia di)?(?: complessiv[io])?[\s.:]*"
    rf"({AMOUNT_PATTERN})"
)


def normalize_exemption(fascia: str) -> str:
    text = re.sub(r"euro|[€\x80]|\s+-\s+", " ", fascia.lower())
    # MEF typos and symbols
    text = re.sub(r"\bimponbil", "imponibil", text)
    text = re.sub(r"\bfinoa\b", "fino a", text)
    text = re.sub(r"<\s*o\s*=", "inferiore o uguale a", text)
    return " ".join(text.split()).rstrip(".")


def parse_employment_exemption(text: str) -> tuple[str, float] | None:
    """Return the key and limit of an exemption reserved to employment and pension income.

    The text must name employment income itself, not only income assimilated to it,
    carry no other requirement, and state a single limit of at least 1.000 euro.
    Smaller amounts are side limits, such as 185,92 euro of land income.
    """
    if not EMPLOYMENT_INCOME.search(ASSIMILATED_INCOME.sub("", text)):
        return None
    if EMPLOYMENT_REQUIREMENTS.search(text):
        return None
    limits = set()
    for comparator, raw_amount in EMPLOYMENT_LIMIT.findall(text):
        amount = parse_amount(raw_amount)
        if amount < 1_000:
            continue
        strict = comparator == "al di sotto" or (
            comparator.startswith("inferior") and "ugual" not in comparator
        )
        limits.add(("els" if strict else "el", amount))
    return limits.pop() if len(limits) == 1 else None


def parse_child_exemption(text: str) -> dict | None:
    match = DEPENDENT_CHILD_EXEMPTION.fullmatch(text)
    if not match:
        return None
    limite, figli, incremento, progressione = match.groups()
    minimo = 4 if figli in {"quattro", "4"} else 3
    minimo_progressione = 4 if progressione == "oltre il quarto" else 3
    if minimo != minimo_progressione:
        return None
    return {"m": minimo, "l": parse_amount(limite), "i": parse_amount(incremento)}


# A comune created by a merger can keep the rates of the former comuni, each for its residents:
# "contribuenti residenti nel territorio dell'ex comune di Nanto"
FORMER_COMUNE = re.compile(r"\b(?:ex|preesistente) comune di (.+)", re.IGNORECASE)


def parse_former_comune(fascia: str) -> str | None:
    """Name of the former comune whose residents pay the rate, or None."""
    m = FORMER_COMUNE.search(fascia)
    return m.group(1).strip() if m else None


def is_bracket_fascia(fascia: str) -> bool:
    """Check if a FASCIA description describes a tax bracket.

    MEF texts do not always name the scaglione: "redditi fino a 15.000,00", "oltre 50000.00".
    """
    return (
        "scaglion" in fascia.lower()
        or parse_bracket_limit(fascia) is not None
        or parse_bracket_start(fascia) is not None
    )


def capitalize_nome(nome: str) -> str:
    """Capitalize each word's first letter, lowercase the rest.
    Handles apostrophes: "ACI SANT'ANTONIO" -> "Aci Sant'Antonio"
    """
    def cap_word(word: str) -> str:
        parts = word.split("'")
        return "'".join(p.capitalize() for p in parts)

    return " ".join(cap_word(w) for w in nome.split())


# ---------------------------------------------------------------------------
# Row parsing
# ---------------------------------------------------------------------------

def collect_aliquota_fascia_pairs(row: dict) -> list[tuple[float | None, str]]:
    """Collect all (aliquota, fascia) pairs from a CSV row, filtering empties."""
    pairs = []
    # First pair is in ALIQUOTA / FASCIA columns
    rate = parse_rate(row.get("ALIQUOTA", ""))
    fascia = row.get("FASCIA", "").strip()
    if rate is not None or fascia:
        pairs.append((rate, fascia))

    # Subsequent pairs: ALIQUOTA_2/FASCIA_2 through ALIQUOTA_12/FASCIA_12
    for i in range(2, 13):
        rate = parse_rate(row.get(f"ALIQUOTA_{i}", ""))
        fascia = row.get(f"FASCIA_{i}", "").strip()
        if rate is not None or fascia:
            pairs.append((rate, fascia))

    return pairs


def is_placeholder(row: dict) -> bool:
    """Check if the row has no deliberation for the year.

    After 20 December MEF keeps this placeholder only for comuni that never introduced
    the addizionale, and repeats the rates in force for the others.
    """
    return row.get("ALIQUOTA", "").strip() == "0*"


def is_non_applica(row: dict) -> bool:
    """Check if the NOTE column says that the comune does not apply the addizionale."""
    return "NON APPLICA" in row.get("NOTE", "").upper()


def is_inapplicable(row: dict) -> bool:
    """Check if the NOTE column says that the deliberation was adopted after the deadline.

    The previous year's rates stay in force (art. 1, c. 169, L. 296/2006) and the late
    deliberation applies from the following year.
    """
    return "INAPPLICABIL" in row.get("NOTE", "").upper()


def is_explicit_zero(row: dict, pairs: list[tuple[float | None, str]]) -> bool:
    """Check if a row without positive rates sets the addizionale to zero.

    A deliberation can abolish the addizionale with a 0 rate, usually with the note
    NON APPLICA. Comuni with no data for the year carry the "0*" placeholder instead,
    which parse_rate turns into None so that the previous year's rates stay in force.
    Rows listing only exemptions with a 0 rate only complete another deliberation.
    """
    if any(rate is not None and rate > 0 for rate, _ in pairs):
        return False
    return is_non_applica(row) or any(
        rate == 0 and not is_exemption_fascia(fascia) for rate, fascia in pairs
    )


def parse_identity(row: dict) -> dict:
    """Name, province and region of the comune."""
    pr = row.get("PR", "").strip()
    return {
        "n": capitalize_nome(row.get("COMUNE", "")),
        "p": pr,
        "r": PROVINCIA_TO_REGIONE.get(pr, ""),
    }


def parse_row(row: dict) -> tuple[str, dict] | None:
    """Parse a single CSV row into a (key, entry) tuple.
    Returns None if the row has no usable data (e.g. "0*" placeholder) or if its rates
    depend on the former comune of residence.
    """
    codice = row.get("CODICE_CATASTALE", "").strip()
    if not codice or not row.get("COMUNE", "").strip():
        return None

    pairs = collect_aliquota_fascia_pairs(row)
    result = parse_identity(row)

    if is_explicit_zero(row, pairs):
        # Exemptions do not matter when nothing is due
        result["a"] = 0
        return codice, result
    if is_non_applica(row):
        print(f"Warning: {codice} is marked NON APPLICA but has positive rates", file=sys.stderr)
    if not pairs:
        return None

    bracket_pairs: list[tuple[float, str]] = []
    has_exemption_text = False

    for rate, fascia in pairs:
        if is_exemption_fascia(fascia):
            has_exemption_text = True
            text = normalize_exemption(fascia)
            general = GENERAL_EXEMPTION.fullmatch(text)
            if general:
                comparator, raw_amount = general.groups()
                amount = parse_amount(raw_amount)
                if amount > 0:
                    key = "es" if comparator in {"inferiore", "inferiori"} else "e"
                    result[key] = max(result.get(key, 0), amount)
                continue
            child_exemption = parse_child_exemption(text)
            if child_exemption:
                result.setdefault("ef", []).append(child_exemption)
                continue
            employment = parse_employment_exemption(text)
            if employment:
                # Several employment limits differ only in conditions the calculator cannot
                # check, such as the pension share, so the lowest one is safe.
                key, amount = employment
                result[key] = min(result.get(key, amount), amount)
            else:
                print(f"Warning: {codice} unhandled exemption: {fascia}", file=sys.stderr)
        elif rate is not None and rate > 0:
            bracket_pairs.append((rate, fascia))

    if not bracket_pairs:
        # No usable rate data found
        return None

    if any(parse_former_comune(fascia) for _, fascia in bracket_pairs):
        # One entry cannot hold these rates. The former comuni keep their own entries.
        print(f"Warning: {codice} has rates by former comune, skipped", file=sys.stderr)
        return None

    # FLAG_NUOVA 2 and 4 identify a standard exemption. Use its amount only if
    # the description is absent, so unhandled descriptions cannot become general exemptions.
    if not has_exemption_text and row.get("FLAG_NUOVA", "").strip() in {"2", "4"}:
        try:
            amount = float(row.get("IMPORTO_ESENTE", "").replace(",", "."))
            if amount > 0 and math.isfinite(amount):
                result["e"] = amount
        except ValueError:
            pass

    # Determine if this is a flat rate or progressive brackets
    has_brackets = any(is_bracket_fascia(f) for _, f in bracket_pairs)

    if has_brackets:
        scaglioni = [
            {"l": parse_bracket_limit(fascia), "a": rate, "start": parse_bracket_start(fascia)}
            for rate, fascia in bracket_pairs
        ]

        # Sort by limite (None = Infinity goes last)
        scaglioni.sort(key=lambda s: s["l"] if s["l"] is not None else float("inf"))
        fill_repeated_limits(codice, scaglioni)
        for s in scaglioni:
            del s["start"]

        result["s"] = scaglioni
    else:
        result["a"] = bracket_pairs[0][0]
    return codice, result


# ---------------------------------------------------------------------------
# CSV parsing
# ---------------------------------------------------------------------------

def previous_year_csv(csv_path: Path) -> Path | None:
    """Path of the previous year's CSV in the same folder, or None if it does not exist."""
    m = re.fullmatch(r"(.*?)(\d{4})", csv_path.stem)
    if not m:
        return None
    path = csv_path.with_name(f"{m.group(1)}{int(m.group(2)) - 1}{csv_path.suffix}")
    return path if path.exists() else None


def read_rows(csv_path: Path) -> dict[str, dict]:
    """Read the CSV rows into a dict keyed by CODICE_CATASTALE."""
    with open(csv_path, encoding="utf-8-sig", newline="") as f:
        return {row["CODICE_CATASTALE"].strip(): row for row in csv.DictReader(f, delimiter=";")}


def parse_rows(rows: Iterable[dict]) -> dict[str, dict]:
    """Parse the rows with usable data into a dict keyed by CODICE_CATASTALE."""
    return dict(parsed for row in rows if (parsed := parse_row(row)) is not None)


def update_archive(
    archive: dict[str, dict], previous: dict[str, dict], rows: dict[str, dict]
) -> dict[str, dict]:
    """Return the archive of a year, given the previous year's archive and the rows of both years.

    The archive lists only the comuni of the year, with their current name and province.
    """
    late = parse_rows(row for row in previous.values() if is_inapplicable(row))
    without_tax = {codice: {"a": 0} for codice, row in previous.items() if is_placeholder(row)}
    current = parse_rows(row for row in rows.values() if not is_inapplicable(row))

    # Later sources win. A comune without any source, such as a new one, stays out.
    entries = without_tax | archive | late | current
    return {
        codice: entries[codice] | parse_identity(row)
        for codice, row in rows.items()
        if codice in entries
    }


# ---------------------------------------------------------------------------
# TypeScript output
# ---------------------------------------------------------------------------

def format_ts_number(value: float) -> str:
    """Format a number for TypeScript output.
    Integers >= 1000 get underscore separators: 15000 -> 15_000
    Decimals are kept as-is: 0.008 -> 0.008, 9999.99 -> 9_999.99
    """
    if value == int(value):
        n = int(value)
        if n >= 1_000:
            # Format with underscore thousands separators
            s = str(n)
            # Insert underscores from right every 3 digits
            parts = []
            while s:
                parts.append(s[-3:])
                s = s[:-3]
            return "_".join(reversed(parts))
        return str(n)
    else:
        # Has decimals: split integer and decimal parts
        int_part = int(value)
        dec_str = f"{value:.10g}"
        if int_part >= 1_000:
            # Format integer part with underscores
            int_formatted = format_ts_number(float(int_part))
            # Get decimal part from the string
            dot_idx = dec_str.index(".")
            return int_formatted + dec_str[dot_idx:]
        return dec_str


def entry_to_ts(entry: dict) -> str:
    """Convert a single entry dict to a TypeScript object literal string."""
    nome = entry["n"].replace("'", "\\'")
    pr = entry.get("p", "")
    regione = entry.get("r", "")
    parts = [f"n: '{nome}'", f"p: '{pr}'", f"r: '{regione}'"]

    if "s" in entry:
        scaglioni_strs = []
        for s in entry["s"]:
            limite = s["l"]
            aliquota = format_ts_number(s["a"])
            if limite is None:
                scaglioni_strs.append(f"{{ l: Infinity, a: {aliquota} }}")
            else:
                scaglioni_strs.append(f"{{ l: {format_ts_number(limite)}, a: {aliquota} }}")
        parts.append(f"s: [{', '.join(scaglioni_strs)}]")
    else:
        parts.append(f"a: {format_ts_number(entry['a'])}")

    for key in ("e", "es", "el", "els"):
        if key in entry:
            parts.append(f"{key}: {format_ts_number(entry[key])}")

    if "ef" in entry:
        rules = [
            "{ " + ", ".join(f"{key}: {format_ts_number(value)}" for key, value in rule.items()) + " }"
            for rule in entry["ef"]
        ]
        parts.append(f"ef: [{', '.join(rules)}]")

    return "{ " + ", ".join(parts) + " }"


def write_ts(entries: dict[str, dict], output_path: Path) -> None:
    """Write the entries dict as a TypeScript file."""
    lines = [
        "// prettier-ignore-file",
        "import type { AddizionaleComunale } from './addizionali';",
        "",
        "export const ADDIZIONALE_DEFAULT = 0.008; // Default 0.8% when data is missing",
        "export const ADDIZIONALI_COMUNALI: Record<string, AddizionaleComunale> = {",
    ]

    for key in sorted(entries.keys()):
        entry = entries[key]
        ts_obj = entry_to_ts(entry)
        lines.append(f"  {key}: {ts_obj},")

    lines.append("};")
    lines.append("")

    with open(output_path, "w", encoding="utf-8") as f:
        f.write("\n".join(lines))


def parse_ts(ts_path: Path) -> dict[str, dict]:
    """Parse a previously generated .ts file back into a dict.
    Uses a pragmatic regex approach since we control the output format.
    """
    content = ts_path.read_text(encoding="utf-8")

    entries: dict[str, dict] = {}

    # Match each entry: KEY: { ... },
    pattern = re.compile(r"^\s+([A-Z0-9]+): (\{.+\}),\s*$", re.MULTILINE)
    for m in pattern.finditer(content):
        key = m.group(1)
        obj_str = m.group(2)

        # Convert TS syntax to JSON-parseable string
        json_str = obj_str
        # Temporarily replace escaped apostrophes (\') with a placeholder
        json_str = json_str.replace("\\'", "@@APO@@")
        # Replace single quotes with double quotes
        json_str = json_str.replace("'", '"')
        # Restore apostrophes inside strings (safe inside double quotes in JSON)
        json_str = json_str.replace("@@APO@@", "'")
        # Replace Infinity with null (we'll restore it later)
        json_str = json_str.replace("Infinity", "null")
        # Remove underscore numeric separators
        json_str = re.sub(r"(\d)_(\d)", r"\1\2", json_str)
        # Add quotes around keys: { nome: -> { "nome":
        json_str = re.sub(r"(\{|,)\s*(\w+):", r'\1 "\2":', json_str)

        try:
            entry = json.loads(json_str)
            entries[key] = entry
        except json.JSONDecodeError as e:
            print(f"Warning: could not parse entry {key}: {e}", file=sys.stderr)
            continue

    return entries


# ---------------------------------------------------------------------------
# Main
# ---------------------------------------------------------------------------

def main():
    parser = argparse.ArgumentParser(
        description="Convert MEF Addizionale Comunale IRPEF CSV to TypeScript."
    )
    parser.add_argument(
        "csv_file",
        type=Path,
        help="Path to the source CSV file",
    )
    parser.add_argument(
        "-o", "--output",
        type=Path,
        required=True,
        help="Path for the output .ts file",
    )
    parser.add_argument(
        "--update",
        type=Path,
        default=None,
        help="Path to an existing .ts file to update (rolling update mode). "
             "Comuni without data in the CSV keep their entry, abolished ones lose it.",
    )

    args = parser.parse_args()

    if not args.csv_file.exists():
        print(f"Error: CSV file not found: {args.csv_file}", file=sys.stderr)
        sys.exit(1)

    rows = read_rows(args.csv_file)
    print(f"Read {len(rows)} comuni from {args.csv_file.name}")

    archive: dict[str, dict] = {}
    if args.update:
        if not args.update.exists():
            print(f"Error: Base .ts file not found: {args.update}", file=sys.stderr)
            sys.exit(1)

        archive = parse_ts(args.update)
        print(f"Loaded {len(archive)} entries from {args.update.name}")

    previous_csv = previous_year_csv(args.csv_file)
    result = update_archive(archive, read_rows(previous_csv) if previous_csv else {}, rows)
    print(f"{len(result.keys() - archive.keys())} added, {len(archive.keys() - rows.keys())} abolished, "
          f"{len(rows.keys() - result.keys())} without a known rate")

    write_ts(result, args.output)
    print(f"Written {len(result)} entries to {args.output}")


if __name__ == "__main__":
    main()
