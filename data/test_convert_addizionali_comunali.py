"""Fixture tests for the MEF CSV parser. Run with: python3 -m unittest discover -s data"""

import contextlib
import csv
import io
import math
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from convert_addizionali_comunali import parse_bracket_limit, parse_row, parse_ts, write_ts

HEADER = (
    "CODICE_CATASTALE;COMUNE;PR;NUMERO_DELIBERA;DATA_DELIBERA;DATA_PUBBLICAZIONE;NOTE;MULTIALIQ;"
    "ALIQUOTA;FASCIA;ALIQUOTA_2;FASCIA_2;ALIQUOTA_3;FASCIA_3;ALIQUOTA_4;FASCIA_4;"
    "ALIQUOTA_5;FASCIA_5;ALIQUOTA_6;FASCIA_6;ALIQUOTA_7;FASCIA_7;ALIQUOTA_8;FASCIA_8;"
    "ALIQUOTA_9;FASCIA_9;ALIQUOTA_10;FASCIA_10;ALIQUOTA_11;FASCIA_11;ALIQUOTA_12;FASCIA_12;"
    "FLAG_NUOVA;IMPORTO_ESENTE"
)

# Real rows from the MEF CSVs, one per FASCIA wording the parser must understand
ROWS = {
    # 2025: "da X a Y" with no currency
    "A060": "A060;ADRO;BS;48;19/12/2024;27/01/2025;DELIBERA ADOTTATA EX ART. 1, COMMA 751, L. 207/2024;SI;0,5;Applicabile a Scaglione da 0 a 15.000,00;,6;Applicabile a scaglione da 15.001,00 a 28.000,00 ;,7;Applicabile a scaglione da 28.001,00 a 50.000,00;,8;Applicabile a scaglione oltre 50.000,00;0;Esenzione per redditi imponibili fino a euro 15.000,00;;;;;;;;;;;;;;;0;0",
    # 2026: "€" instead of "euro", open-ended last bracket with only "DA"
    "A264": "A264;AMENO;NO;32;17/12/2025;30/04/2026;DELIBERA ADOTTATA EX ART. 1, COMMA 751, L. 207/2024;SI;0,2;Applicabile a  SCAGLIONE DI REDDITO FINO A € 15.000,00;,4;Applicabile a SCAGLIONE DI REDDITO DA € 15.000,01 A € 28.000,00;,6;Applicabile a SCAGLIONE DI REDDITO DA € 28.000,01 A € 50.000,00;,8;Applicabile a SCAGLIONE DI REDDITO DA € 50.000,01 ;0;Esenzione per redditi imponibili fino a euro 12.000,00;;;;;;;;;;;;;;;0;0",
    # 2025: "da euro X a euro Y"
    "E668": "E668;LONDA;FI;15;27/03/2025;18/09/2025;DELIBERA ADOTTATA EX ART. 1, COMMA 751, L. 207/2024;SI;0,69;Applicabile a scaglione di reddito fino a euro 15.000,00;,76;Applicabile a scaglione di reddito da euro 15.000,01 a euro 28.000,00;,77;Applicabile a scaglione di reddito da euro 28.000,01 a euro 50.000,00;,79;Applicabile a scaglione di reddito oltre euro 50.000,00;0;Esenzione per redditi imponibili fino a euro 10.000,00;;;;;;;;;;;;;;;0;0",
    # 2026: "oltre X fino a Y" is a closed bracket
    "A157": "A157;ALBIANO D'IVREA;TO;31;15/12/2025;10/06/2026;DELIBERA ADOTTATA EX ART. 1, COMMA 751, L. 207/2024;SI;0,58;Applicabile a  scaglione di reddito fino a euro 15.000,00;,61;Applicabile a scaglione di reddito da euro 15.000,01 fino a euro 28.000,00;,68;Applicabile a scaglione di reddito oltre euro 28.000,00 fino a euro 50.000,00;,75;Applicabile a scaglione di reddito oltre euro 50.000,00;;;;;;;;;;;;;;;;;0;0",
    # 2026: "oltre ad euro X" is open-ended despite the "ad"
    "I588": "I588;SELLERO;BS;40;29/12/2025;05/03/2026;MODIFICA;SI;0,2;Applicabile a scaglione di reddito fino a euro 15.000,00;,5;Applicabile a scaglione di reddito da euro 15.000,01 fino a euro 28.000,00;,7;Applicabile a scaglione di reddito da euro 28.000,01 fino a euro 50.000,00;,8;Applicabile a scaglione di reddito oltre ad euro 50.000,00;0;Esenzione per redditi fino ad euro 10.000,00;;;;;;;;;;;;;;;0;0",
    # 2026: the third bracket repeats the second bracket's text
    "A112": "A112;AIRUNO;LC;41;22/12/2025;13/01/2026;DELIBERA ADOTTATA EX ART. 1, COMMA 751, L. 207/2024;SI;0,33;Applicabile a scaglione di reddito fino a euro 15.000,00;,35;Applicabile a scaglione di reddito da euro 15.000,01 fino a euro 28.000,00;,5;Applicabile a scaglione di reddito da euro 15.000,01 fino a euro 28.000,00;,8;Applicabile a scaglione di reddito oltre euro 50.000,00;;;;;;;;;;;;;;;;;0;0",
    # 2025: flat rate with exemption in IMPORTO_ESENTE
    "F205": "F205;MILANO;MI;46;28/09/2020;20/12/2025;CONFERMA;SI;0;Esenzione per redditi imponibili fino a euro 23.000,00;,8;Aliquota unica;;;;;;;;;;;;;;;;;;;;;2;23000",
    # 2026: separate unconditional and dependent-child exemptions
    "A650": "A650;BARDOLINO;VR;41;22/12/2025;29/01/2026;CONFERMA;SI;0,4;Aliquota unica;0;Esenzione per redditi fino a 28.000,00 euro;0;Esenzione per  famiglie con reddito complessivo imponibile non superiore a 35.000,00 euro  - ed aventi fiscalmente a carico tre o più figli, con innalzamento di euro 10.000,00 - per ogni figlio a carico oltre il terzo;;;;;;;;;;;;;;;;;;;5;0",
    # 2025: child count written as a digit, followed by a start year and a regulation reference
    "H608": "H608;ROVERE' VERONESE;VR;85;04/12/2012;20/12/2025;CONFERMA;SI;0,8;Aliquota unica;0;Esenzione per le famiglie con reddito complessivo imponibile non superiore ad euro 50.000,00  ed aventi fiscalmente a carico 4 figli con innalzamento di euro 10.000,00 per ogni figlio a carico oltre il quarto a partire dall'anno 2008 (art.3bis del regolamento c.le approvato con cc. n. 38 del 20.11.2007);;;;;;;;;;;;;;;;;;;;;5;0",
    # 2025: higher limit for employment and pension income, lower limit for everyone
    "C113": "C113;CASTELFRANCO DI SOTTO;PI;12;28/04/2023;20/12/2025;CONFERMA;SI;0,8;Aliquota unica;0;Esenzione per i contribuenti  con un reddito complessivo IRPEF non superiore a 12.000,00 euro derivante esclusivamente  da redditi da lavoro dipendente ed assimilato (art.49, comma 1, e art.50 lett a) b) c), c-bis),  d) h-bis) e l) del T.U.I.R) e redditi da pensione (art.49, comma 2 del T.U.I.R);0;Esenzione per tutti i  contribuenti con un reddito complessivo IRPEF non superiore a 10.000,00 euro;;;;;;;;;;;;;;;;;;;5;0",
    # 2026: strict employment limits that depend on the pension share
    "H996": "H996;SAN MARTINO DI VENEZZE;RO;35;17/12/2025;27/01/2026;CONFERMA;SI;0,8;Aliquota unica;0;Esenzione per reddito complessivo IRPEF, derivante per almeno il 90 % da pensione, inferiore a Euro 12.000,00;0;Esenzione per reddito complessivo IRPEF, derivante per almeno il 90% da lavoro dipendente, inferiore a Euro 8.000,00;0;Esenzione per reddito complessivo IRPEF, derivante per almeno il 90% da pensione e da lavoro dipendente, inferiore a Euro 12.000,00;;;;;;;;;;;;;;;;;5;0",
    # 2025: the second exemption covers income other than employment and pensions
    "F686": "F686;MONTOPOLI IN VAL D'ARNO;PI;61;30/12/2024;20/01/2025;MODIFICA;SI;0,78;Applicabile a scaglione di reddito fino a euro 28.000,00;,79;Applicabile a scaglione di reddito da euro 28.000,01 fino a euro 50.000,00;,8;Applicabile a scaglione di reddito oltre euro 50.000,00;0;Esenzione per i contribuenti in possesso di reddito imponibile ai fini dell’imposta sul reddito delle persone fisiche, da lavoro dipendente e assimilato e da pensione, annuo non superiore a euro 14.000,00;0;Esenzione per i contribuenti in possesso di reddito imponibile ai fini dell’imposta sul reddito delle persone fisiche, diverso da quello da pensione, da lavoro dipendente e assimilato, annuo non superiore a euro 13.000,00;;;;;;;;;;;;;;;6;0",
}


def parse(codice: str) -> dict:
    row = next(csv.DictReader(io.StringIO(HEADER + "\n" + ROWS[codice]), delimiter=";"))
    with contextlib.redirect_stderr(io.StringIO()):
        parsed = parse_row(row)
    assert parsed is not None
    return parsed[1]


def limits(codice: str) -> list[float | None]:
    return [s["l"] for s in parse(codice)["s"]]


def rates(codice: str) -> list[float]:
    return [s["a"] for s in parse(codice)["s"]]


class BracketLimitTest(unittest.TestCase):
    def test_wordings(self):
        cases = {
            "Applicabile a scaglione di reddito fino a euro 15.000,00": 15_000,
            "Applicabile a scaglione di reddito fino a € 15.000,00": 15_000,
            "Applicabile a scaglione di reddito fino a €. 15.000,00": 15_000,
            "Applicabile a scaglione di reddito fino a euro15.000,00": 15_000,
            "Applicabile a scaglione di reddito fino a 15.000 ,00": 15_000,
            "Applicabile a scaglione di reddito a euro 15.000,00": 15_000,
            "Applicabile a scaglione da 0 a 15.000,00": 15_000,
            "Applicabile a scaglione di reddito da €15.000,01 a €28.000,00": 28_000,
            "Applicabile a scaglione di reddito da euro 15.000,01 ad euro 28.000,00": 28_000,
            "Applicabile a scaglione di reddito da euro 15.000,01 e fino a €euro 28.000,00": 28_000,
            "Applicabile a scaglione di reddito tra euro 15.000,01 ed euro 28.000,00": 28_000,
            "Applicabile a scaglione di reddito oltre euro 28.000,00 fino a euro 50.000,00": 50_000,
            "applicabile a scaglione di reddito da a euro 28.000,01 fino a euro 50.000,00": 50_000,
            "Applicabile a 2 scaglione da  15.001,00 ad  28.000,00": 28_000,
            "Applicabile a scaglione di reddito da euro 0 ad euro 15.000,00 (per redditi superiori a euro 10.000,00)": 15_000,
            "Applicabile a scaglione di reddito oltre euro 50.000,00": None,
            "Applicabile a scaglione di reddito oltre ad euro 50.000,00": None,
            "Applicabile a scaglione di reddito oltre i 75.000,00 euro": None,
            "Applicabile a scaglione di reddito superiore a euro 75.000,00": None,
            "Applicabile a scaglione di reddito da euro 75.000,01": None,
            "Applicabile a scaglione di reddito da 75.001,00 euro": None,
        }
        for fascia, expected in cases.items():
            with self.subTest(fascia=fascia):
                self.assertEqual(parse_bracket_limit(fascia), expected)


class ParseRowTest(unittest.TestCase):
    def test_brackets_without_currency(self):
        self.assertEqual(limits("A060"), [15_000, 28_000, 50_000, None])
        self.assertEqual(rates("A060"), [0.005, 0.006, 0.007, 0.008])
        self.assertEqual(parse("A060")["e"], 15_000)

    def test_brackets_with_euro_sign(self):
        self.assertEqual(limits("A264"), [15_000, 28_000, 50_000, None])
        self.assertEqual(rates("A264"), [0.002, 0.004, 0.006, 0.008])

    def test_brackets_da_euro_a_euro(self):
        self.assertEqual(limits("E668"), [15_000, 28_000, 50_000, None])

    def test_oltre_with_upper_bound_is_closed(self):
        self.assertEqual(limits("A157"), [15_000, 28_000, 50_000, None])
        self.assertEqual(rates("A157"), [0.0058, 0.0061, 0.0068, 0.0075])

    def test_oltre_ad_is_open(self):
        self.assertEqual(limits("I588"), [15_000, 28_000, 50_000, None])

    def test_repeated_bracket_ends_where_next_starts(self):
        self.assertEqual(limits("A112"), [15_000, 28_000, 50_000, None])
        self.assertEqual(rates("A112"), [0.0033, 0.0035, 0.005, 0.008])

    def test_flat_rate(self):
        entry = parse("F205")
        self.assertEqual(entry["a"], 0.008)
        self.assertEqual(entry["e"], 23_000)
        self.assertNotIn("s", entry)

    def test_bardolino_exemptions_survive_rolling_update(self):
        entry = parse("A650")
        self.assertEqual(entry["a"], 0.004)
        self.assertEqual(entry["e"], 28_000)
        self.assertEqual(entry["ef"], [{"m": 3, "l": 35_000, "i": 10_000}])
        entries = {"A650": entry}
        with TemporaryDirectory() as directory:
            path = Path(directory) / "comunali.ts"
            write_ts(entries, path)
            self.assertEqual(parse_ts(path), entries)

    def test_child_count_as_digit_with_regulation_reference(self):
        self.assertEqual(parse("H608")["ef"], [{"m": 4, "l": 50_000, "i": 10_000}])

    def test_employment_exemption_is_kept_apart_from_the_general_one(self):
        entry = parse("C113")
        self.assertEqual(entry["e"], 10_000)
        self.assertEqual(entry["el"], 12_000)
        entries = {"C113": entry}
        with TemporaryDirectory() as directory:
            path = Path(directory) / "comunali.ts"
            write_ts(entries, path)
            self.assertEqual(parse_ts(path), entries)

    def test_employment_exemptions_with_pension_shares_keep_the_lowest_limit(self):
        entry = parse("H996")
        self.assertEqual(entry["els"], 8_000)
        self.assertNotIn("e", entry)
        self.assertNotIn("el", entry)

    def test_exemption_for_other_income_stays_unhandled(self):
        row = next(csv.DictReader(io.StringIO(HEADER + "\n" + ROWS["F686"]), delimiter=";"))
        with contextlib.redirect_stderr(io.StringIO()) as warnings:
            _, entry = parse_row(row)
        self.assertEqual(entry["el"], 14_000)
        self.assertNotIn("e", entry)
        self.assertIn("diverso da quello da pensione", warnings.getvalue())
        self.assertNotIn("annuo non superiore a euro 14.000,00", warnings.getvalue())

    def test_unhandled_exemption_is_reported_without_using_its_amount(self):
        row = next(csv.DictReader(io.StringIO(HEADER + "\n" + ROWS["F205"]), delimiter=";"))
        fascia = "Esenzione per redditi imponibili fino a euro 23.000,00 con almeno due figli minori"
        row["FASCIA"] = fascia
        with contextlib.redirect_stderr(io.StringIO()) as warnings:
            _, entry = parse_row(row)
        self.assertNotIn("e", entry)
        self.assertNotIn("ef", entry)
        self.assertIn("F205", warnings.getvalue())
        self.assertIn(fascia, warnings.getvalue())

    def test_scaglioni_ascend_with_one_open_bracket(self):
        for codice in ROWS:
            entry = parse(codice)
            if "s" not in entry:
                continue
            with self.subTest(codice=codice):
                bounds = [math.inf if l is None else l for l in limits(codice)]
                self.assertEqual(bounds[-1], math.inf)
                self.assertTrue(all(a < b for a, b in zip(bounds, bounds[1:])))


if __name__ == "__main__":
    unittest.main()
