"""Fixture tests for the MEF CSV parser. Run with: python3 -m unittest discover -s data"""

import contextlib
import csv
import io
import math
from pathlib import Path
import sys
from tempfile import TemporaryDirectory
import unittest
from unittest import mock

from convert_addizionali_comunali import (
    PROVINCIA_TO_REGIONE,
    collect_aliquota_fascia_pairs,
    main,
    parse_bracket_limit,
    parse_former_comune,
    parse_row,
    parse_ts,
    update_archive,
    write_ts,
)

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
    # 2026: deliberations that do not apply the addizionale
    "A113": "A113;AISONE;CN;20;16/12/2025;07/01/2026;NON APPLICA;NO;0;Aliquota unica;;;;;;;;;;;;;;;;;;;;;;;1;0",
    "G108": "G108;ORIO AL SERIO;BG;47;15/12/2025;19/01/2026;NON APPLICA;NO;0;Aliquota unica;;;;;;;;;;;;;;;;;;;;;;;1;0",
    # 2025: a deliberation that lowers the rate to zero without the NON APPLICA note
    "E297": "E297;INCUDINE;BS;25;27/12/2024;20/01/2025;MODIFICA;NO;0;Aliquota unica;;;;;;;;;;;;;;;;;;;;;;;1;0",
    # 2026: plural "scaglioni"
    "D327": "D327;DOLZAGO;LC;44;20/12/2025;08/06/2026;DELIBERA ADOTTATA EX ART. 1, COMMA 751, L. 207/2024;SI;0,2;Applicabile a scaglioni di reddito fino a euro 15.000,00;,35;Applicabile a scaglioni di reddito da euro 15.000,01 fino a euro 28.000,00;,5;Applicabile a scaglioni di reddito da euro 28.000,01 fino a euro 50.000,00;,75;Applicabile a scaglioni di reddito oltre euro 50.000,00;0;Esenzione per redditi imponibili fino a euro 15.000,00;;;;;;;;;;;;;;;0;0",
    # 2026: brackets described as "redditi"
    "L706": "L706;VEDELAGO;TV;55;19/12/2025;09/01/2026;CONFERMA;SI;0,6;Applicabile a redditi fino a 15.000,00 euro;,8;Applicabile a redditi DA 15.000,01 euro A 28.000,00 EURO;,8;Applicabile a redditi DA 28.000,01 euro A 50.000,00 EURO;,8;Applicabile a redditi OLTRE I 50.000,01 EURO;;;;;;;;;;;;;;;;;0;0",
    # 2025: bare ranges, with and without a dash
    "D317": "D317;DOLCE';VR;40;30/12/2024;24/01/2025;DELIBERA ADOTTATA EX ART. 1, COMMA 751, L. 207/2024;SI;0,7;Applicabile a  0.00 - 15000.00;,72;Applicabile a 15000.01 a 28000.00;,78;Applicabile a 28000.00 a 50000.00;,8;Applicabile a oltre 50000.00;0;Esenzione per redditi imponibili fino a euro 15.000,00;;;;;;;;;;;;;;;0;0",
    # 2026: repeated cents, "28.000,00,00"
    "D510": "D510;FAUGLIA;PI;52;31/12/2025;22/01/2026;DELIBERA ADOTTATA EX ART. 1, COMMA 751, L. 207/2024;SI;0,53;Applicabile a scaglione di reddito fino a euro 15.000,00;,77;Applicabile a scaglione di reddito da euro 15.000,01 fino a euro 28.000,00,00;,78;Applicabile a scaglione di reddito da euro 28.000,01 fino a euro 50.000,00,00;,8;Applicabile a scaglione di reddito oltre euro 50.000,00;0;Esenzione per redditi imponibili fino a euro 7.500,00;;;;;;;;;;;;;;;0;0",
    # 2025: general exemption with a TUIR reference and "inferiore/uguale"
    "G478": "G478;PERUGIA;PG;110;25/11/2013;20/12/2025;CONFERMA;SI;0,8;Aliquota unica;0;Esenzione per i contribuenti con reddito complessivo, ai sensi dell'art. 8 del D.P.R. n. 917/1986 (TUIR), inferiore/uguale ad euro 12.500,00;;;;;;;;;;;;;;;;;;;;;5;0",
    # 2025: general exemption with "< o ="
    "G535": "G535;PIACENZA;PC;8;27/02/2023;20/12/2025;DELIBERA ADOTTATA EX ART. 1, COMMA 751, L. 207/2024;SI;0,69;Applicabile a scaglione di reddito fino a euro 15.000,00;,7;Applicabile a scaglione di reddito da euro 15.000,01 fino a euro 28.000,00;,79;Applicabile a scaglione di reddito da euro 28.000,01 fino a euro 50.000,00;,8;Applicabile a scaglione di reddito oltre euro 50.000,00;0;Esenzione per soggetti con reddito imponibile determinato ai fini IRPEF < o = euro 15.000,00;0;Esenzione per soggetti facenti parte di un nucleo familiare che da attestazione ISEE risulta composto da almeno 5 componenti e risulta avere un reddito ISEE non superiore a 15.000,00 euro;;;;;;;;;;;;;0;0",
    # 2026: general exemption with typos
    "E793": "E793;MADIGNANO;CR;49;15/12/2025;12/01/2026;DELIBERA ADOTTATA EX ART. 1, COMMA 751, L. 207/2024;SI;0,55;Applicabile a scaglione di reddito fino a euro 15.000,00;,65;Applicabile a scaglione di reddito DA euro 15.000,01  fino a euro 28.000,00;,75;Applicabile a scaglione di reddito DA euro 28.000,01 fino A euro 50.000,00;,8;Applicabile a scaglione di reddito OLTRE euro 50.000,00;0;Esenzione per redditi imponbili finoa euro 7.500.00;;;;;;;;;;;;;;;0;0",
    # 2026: strict employment limit written as "al di sotto di"
    "L876": "L876;VIGGIU';VA;52;22/12/2025;14/12/2026;ERRATA CORRIGE;SI;0,7;Aliquota unica;0;Esenzione per redditi da pensione e lavoro dipendente al di sotto di euro 7500.00;;;;;;;;;;;;;;;;;;;;;5;0",
    # 2025: employment income certified by the CUD
    "L269": "L269;TORRE D'ISOLA;PV;28;12/12/2023;20/12/2025;CONFERMA;SI;0,8;Aliquota unica;0;Esenzione per detentori di redditi certificati da CUD pari o inferiori a euro 9.500,00;;;;;;;;;;;;;;;;;;;;;5;0",
}

# Real rows that must not change the archive
SKIPPED_ROWS = {
    # 2026: placeholder of a comune without a deliberation for the year
    "A001": "A001;ABANO TERME;PD;;;;;NO;0*;;;;;;;;;;;;;;;;;;;;;;;;;0",
    # 2012: only exemptions with a zero rate, completing an earlier deliberation
    "C635": "C635;CHIGNOLO D'ISOLA;BG;13;19/05/2012;16/07/2012;INTEGRA PUBBLICAZIONE - STESSA NOTA ISTRUTTORIA;NO;0;Esenzione per i pensionati con età fino a 75 anni con reddito complessivo irpef lordo fino a euro 7.535,00;0;Esenzione per i pensionati con età oltre i 75 anni con reddito complessivo irpef lordo fino a euro 7.785,00;0;Esenzione per i lavoratori dipendenti con reddito complessivo irpef lordo fino a euro 8.030,00;;;;;;;;;;;;;;;;;;;1;0",
    # 2026: rates by former comune, after a merger
    "M439": "M439;CASTEGNERO NANTO;VI;8;30/04/2026;15/12/2026;ISTITUISCE - COMUNE RISULTANTE DA FUSIONE;SI;0,65;Applicabile a CONTRIBUENTI RESIDENTI NEL TERRITORIO DELL'EX COMUNE DI CASTEGNERO;,75;Applicabile a CONTRIBUENTI RESIDENTI NEL TERRITORIO DELL'EX COMUNE DI NANTO;;;;;;;;;;;;;;;;;;;;;0;0",
}

# Real rows of successive years, for the rolling update of generate-comunali.sh
YEARS = {
    2020: [
        "A113;AISONE;CN;20;19/12/2019;17/02/2020;CONFERMA;NO;0,2;Aliquota unica;;;;;;;;;;;;;;;;;;;;;;;1;0",
        "E297;INCUDINE;BS;03;06/03/2019;18/12/2020;CONFERMA;NO;0,8;Aliquota unica;;;;;;;;;;;;;;;;;;;;;;;1;0",
        "G108;ORIO AL SERIO;BG;46;21/12/2019;22/06/2020;NON APPLICA;NO;0;Aliquota unica;;;;;;;;;;;;;;;;;;;;;;;1;0",
    ],
    2025: [
        "A113;AISONE;CN;20;17/12/2024;15/01/2025;NON APPLICA;NO;0;Aliquota unica;;;;;;;;;;;;;;;;;;;;;;;1;0",
        ROWS["E297"],
        "G108;ORIO AL SERIO;BG;42;22/12/2023;20/12/2025;NON APPLICA;NO;0;Aliquota Unica;;;;;;;;;;;;;;;;;;;;;;;1;0",
    ],
    2026: [
        ROWS["A113"],
        "E297;INCUDINE;BS;;;;;NO;0*;;;;;;;;;;;;;;;;;;;;;;;;;0",
        ROWS["G108"],
    ],
}

# Real rows of two comuni with a deliberation adopted after the deadline
LATE_YEARS = {
    2024: [
        "L676;VARCO SABINO;RI;9;25/07/2015;20/12/2024;CONFERMA;NO;0,4;Aliquota unica;;;;;;;;;;;;;;;;;;;;;;;1;0",
        "B097;BOVA;RC;01;27/03/2024;16/04/2024;CONFERMA;NO;0,5;Aliquota unica;;;;;;;;;;;;;;;;;;;;;;;1;0",
    ],
    2025: [
        "L676;VARCO SABINO;RI;4;18/04/2025;08/07/2025;INAPPLICABILE PER IL 2025 (ADOTTATA OLTRE TERMINE - ART. 1, C. 750 E 751, L. 207/2024);NO;0,8;Aliquota unica;;;;;;;;;;;;;;;;;;;;;;;1;0",
        "B097;BOVA;RC;05;28/03/2025;15/04/2025;CONFERMA;NO;0,5;Aliquota unica;;;;;;;;;;;;;;;;;;;;;;;1;0",
    ],
    2026: [
        "L676;VARCO SABINO;RI;;;;;NO;0*;;;;;;;;;;;;;;;;;;;;;;;;;0",
        "B097;BOVA;RC;7;27/04/2026;07/05/2026;ATTO OLTRE TERMINE - ALIQUOTE INAPPLICABILI PER IL 2026;NO;0,8;Aliquota unica;;;;;;;;;;;;;;;;;;;;;;;1;0",
    ],
}

# Real rows of an abolished comune (D902), one that changes province (G015), one that never
# introduced the addizionale (L378) and one created in 2026 that has no rate yet (M439)
CHANGING_YEARS = {
    2024: [
        "D902;GAMBUGLIANO;VI;8;23/02/2023;20/12/2024;CONFERMA;NO;0,8;Aliquota unica;;;;;;;;;;;;;;;;;;;;;;;1;0",
        "G015;OLBIA;SS;118;15/11/2007;20/12/2024;CONFERMA;NO;0,8;Aliquota unica;;;;;;;;;;;;;;;;;;;;;;;1;0",
        "L378;TRENTO;TN;;;;;NO;0*;;;;;;;;;;;;;;;;;;;;;;;;;0",
    ],
    2025: [
        "G015;OLBIA;SS;118;15/11/2007;20/12/2025;CONFERMA;NO;0,8;Aliquota unica;;;;;;;;;;;;;;;;;;;;;;;1;0",
        "L378;TRENTO;TN;;;;;NO;0*;;;;;;;;;;;;;;;;;;;;;;;;;0",
    ],
    2026: [
        "G015;OLBIA;OT;;;;;NO;0*;;;;;;;;;;;;;;;;;;;;;;;;;0",
        "L378;TRENTO;TN;;;;;NO;0*;;;;;;;;;;;;;;;;;;;;;;;;;0",
        "M439;CASTEGNERO NANTO;VI;;;;;NO;0*;;;;;;;;;;;;;;;;;;;;;;;;;0",
    ],
}

ZERO = {"a": 0}

# IRPEF bounds that comuni can use until 2027 (art. 1, c. 750 and 751, L. 207/2024)
BRACKET_LIMITS = {(28_000, 50_000, None), (15_000, 28_000, 50_000, None)}


def read_row(line: str) -> dict:
    return next(csv.DictReader(io.StringIO(HEADER + "\n" + line), delimiter=";"))


def parse(codice: str) -> dict:
    with contextlib.redirect_stderr(io.StringIO()):
        parsed = parse_row(read_row(ROWS[codice]))
    assert parsed is not None
    return parsed[1]


def rates_only(entry: dict) -> dict:
    """The entry without the name, province and region."""
    return {key: value for key, value in entry.items() if key not in {"n", "p", "r"}}


def run_rolling_update(directory: Path, years: dict[int, list[str]] = YEARS) -> dict[int, dict[str, dict]]:
    """Import the years one after the other as generate-comunali.sh does, returning each year's archive."""
    archives = {}
    previous = None
    for year, lines in years.items():
        source = directory / f"Add_comunale_irpef{year}.csv"
        source.write_text(HEADER + "\n" + "\n".join(lines) + "\n", encoding="utf-8")
        output = directory / f"{year}.comunali.ts"
        argv = ["convert_addizionali_comunali.py", str(source), "-o", str(output)]
        if previous:
            argv += ["--update", str(previous)]
        with (
            mock.patch.object(sys, "argv", argv),
            contextlib.redirect_stdout(io.StringIO()),
            contextlib.redirect_stderr(io.StringIO()),
        ):
            main()
        archives[year] = parse_ts(output)
        previous = output
    return archives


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
            "Applicabile a scaglioni di reddito da euro 28.000,01 fino a euro 50.000,00": 50_000,
            "Applicabile a redditi DA 15.000,01 euro A 28.000,00 EURO": 28_000,
            "Applicabile a  0.00 - 15000.00": 15_000,
            "Applicabile a 15000.01 a 28000.00": 28_000,
            "Applicabile a scaglione di reddito da euro 15.000,01 fino a euro 28.000,00,00": 28_000,
            "Applicabile a redditi imponibili tra € 28.000,01 e € 50.000,00": 50_000,
            "Applicabile a scaglione di reddito fino al 15.000,00": 15_000,
            "Applicabile a scaglione di reddito superiore al 50.000,00": None,
            "Applicabile a redditi OLTRE I 50.000,01 EURO": None,
            "Applicabile a oltre 50000.00": None,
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

    def test_brackets_without_the_word_scaglione(self):
        expected = {
            "D327": [0.002, 0.0035, 0.005, 0.0075],
            "L706": [0.006, 0.008, 0.008, 0.008],
            "D317": [0.007, 0.0072, 0.0078, 0.008],
        }
        for codice, aliquote in expected.items():
            with self.subTest(codice=codice):
                self.assertEqual(limits(codice), [15_000, 28_000, 50_000, None])
                self.assertEqual(rates(codice), aliquote)

    def test_repeated_cents(self):
        self.assertEqual(limits("D510"), [15_000, 28_000, 50_000, None])

    def test_general_exemption_wordings(self):
        for codice, soglia in {"G478": 12_500, "G535": 15_000, "E793": 7_500}.items():
            with self.subTest(codice=codice):
                self.assertEqual(parse(codice)["e"], soglia)

    def test_employment_exemption_wordings(self):
        self.assertEqual(parse("L876")["els"], 7_500)
        self.assertEqual(parse("L269")["el"], 9_500)
        for codice in ("L876", "L269"):
            self.assertNotIn("e", parse(codice))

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


class ZeroRateTest(unittest.TestCase):
    def test_non_applica_sets_the_rate_to_zero(self):
        for codice in ("A113", "G108"):
            with self.subTest(codice=codice):
                self.assertEqual(rates_only(parse(codice)), ZERO)

    def test_zero_rate_without_note_sets_the_rate_to_zero(self):
        self.assertEqual(rates_only(parse("E297")), ZERO)

    def test_rows_without_a_rate_for_the_whole_comune_are_skipped(self):
        for codice, line in SKIPPED_ROWS.items():
            with self.subTest(codice=codice), contextlib.redirect_stderr(io.StringIO()):
                self.assertIsNone(parse_row(read_row(line)))

    def test_non_applica_with_a_positive_rate_keeps_the_rate_and_warns(self):
        # 2006: the deliberation is later published with a zero rate
        line = "A521;AVISE;AO;19;28/02/2006;20/07/2006;NON APPLICA;NO;0,2;Aliquota unica;;;;;;;;;;;;;;;;;;;;;;;1;0"
        with contextlib.redirect_stderr(io.StringIO()) as warnings:
            _, entry = parse_row(read_row(line))
        self.assertEqual(rates_only(entry), {"a": 0.002})
        self.assertIn("A521 is marked NON APPLICA", warnings.getvalue())

    def test_every_non_applica_row_of_2026_sets_the_rate_to_zero(self):
        path = Path(__file__).with_name("Add_comunale_irpef2026.csv")
        with open(path, encoding="utf-8-sig", newline="") as f:
            rows = [row for row in csv.DictReader(f, delimiter=";") if "NON APPLICA" in row["NOTE"]]
        self.assertGreater(len(rows), 0)
        for row in rows:
            with self.subTest(codice=row["CODICE_CATASTALE"]):
                parsed = parse_row(row)
                self.assertIsNotNone(parsed)
                self.assertEqual(rates_only(parsed[1]), ZERO)

    def test_zero_rate_survives_the_rolling_update(self):
        with TemporaryDirectory() as directory:
            archives = run_rolling_update(Path(directory))
        self.assertEqual(rates_only(archives[2020]["A113"]), {"a": 0.002})
        self.assertEqual(rates_only(archives[2020]["E297"]), {"a": 0.008})
        self.assertEqual(rates_only(archives[2020]["G108"]), ZERO)
        for year in (2025, 2026):
            for codice in ("A113", "E297", "G108"):
                with self.subTest(year=year, codice=codice):
                    self.assertEqual(rates_only(archives[year][codice]), ZERO)
        self.assertEqual(archives[2026]["G108"]["n"], "Orio Al Serio")


class LateDeliberationTest(unittest.TestCase):
    def test_late_deliberation_applies_from_the_following_year(self):
        with TemporaryDirectory() as directory:
            archives = run_rolling_update(Path(directory), LATE_YEARS)
        # L676: late in 2025, B097: late in 2026
        expected = {2024: (0.004, 0.005), 2025: (0.004, 0.005), 2026: (0.008, 0.005)}
        for year, aliquote in expected.items():
            with self.subTest(year=year):
                self.assertEqual(tuple(archives[year][c]["a"] for c in ("L676", "B097")), aliquote)


class ComuniListTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        with TemporaryDirectory() as directory:
            cls.archives = run_rolling_update(Path(directory), CHANGING_YEARS)

    def test_abolished_comune_is_removed(self):
        self.assertIn("D902", self.archives[2024])
        self.assertNotIn("D902", self.archives[2025])
        self.assertNotIn("D902", self.archives[2026])

    def test_comune_without_the_addizionale_has_a_zero_rate_from_the_following_year(self):
        # The placeholder of a year still open does not tell that the comune has no addizionale
        self.assertNotIn("L378", self.archives[2024])
        self.assertEqual(self.archives[2026]["L378"], {"n": "Trento", "p": "TN", "r": "TN", "a": 0})

    def test_new_comune_without_a_rate_stays_out(self):
        self.assertNotIn("M439", self.archives[2026])

    def test_placeholder_keeps_the_rate_and_updates_the_province(self):
        before, after = self.archives[2025]["G015"], self.archives[2026]["G015"]
        self.assertEqual((before["p"], after["p"]), ("SS", "OT"))
        self.assertEqual(rates_only(after), rates_only(before))

    def test_open_previous_year_does_not_clear_a_known_rate(self):
        row = read_row(SKIPPED_ROWS["A001"])
        archive = {"A001": {"n": "Abano Terme", "p": "PD", "r": "VE", "a": 0.008}}
        self.assertEqual(update_archive(archive, {"A001": row}, {"A001": row}), archive)


class CurrentCsvTest(unittest.TestCase):
    """Checks every row of the latest CSVs, so that new MEF wordings stop the daily update."""

    @classmethod
    def setUpClass(cls):
        cls.rows = []
        for year in (2025, 2026):
            path = Path(__file__).with_name(f"Add_comunale_irpef{year}.csv")
            with open(path, encoding="utf-8-sig", newline="") as f:
                cls.rows += [(year, row) for row in csv.DictReader(f, delimiter=";")]

    def test_every_province_has_a_region(self):
        unknown = {row["PR"] for _, row in self.rows if row["PR"] not in PROVINCIA_TO_REGIONE}
        self.assertEqual(unknown, set())

    def test_rows_with_several_rates_become_irpef_brackets(self):
        errors = []
        for year, row in self.rows:
            with contextlib.redirect_stderr(io.StringIO()):
                parsed = parse_row(row)
            if parsed is None:
                continue
            codice, entry = parsed
            positive = [rate for rate, _ in collect_aliquota_fascia_pairs(row) if rate]
            if "s" in entry:
                if tuple(s["l"] for s in entry["s"]) not in BRACKET_LIMITS:
                    errors.append(f"{year} {codice} {entry['n']}: {entry['s']}")
            elif len(positive) > 1:
                errors.append(f"{year} {codice} {entry['n']}: flat rate from {positive}")
        self.assertEqual(errors, [])

    def test_former_comuni_keep_the_rates_set_by_the_merged_comune(self):
        """The form lists the former comuni when the rates of the merged one depend on them."""
        archive, previous = {}, {}
        for year in (2025, 2026):
            rows = {row["CODICE_CATASTALE"]: row for y, row in self.rows if y == year}
            with contextlib.redirect_stderr(io.StringIO()):
                archive = update_archive(archive, previous, rows)
            previous = rows
            rates = {(entry["n"].upper(), entry["p"]): entry.get("a") for entry in archive.values()}
            for codice, row in rows.items():
                for rate, fascia in collect_aliquota_fascia_pairs(row):
                    former = parse_former_comune(fascia)
                    if rate and former:
                        with self.subTest(year=year, codice=codice, former=former):
                            self.assertEqual(rates.get((former.upper(), row["PR"])), rate)


if __name__ == "__main__":
    unittest.main()
