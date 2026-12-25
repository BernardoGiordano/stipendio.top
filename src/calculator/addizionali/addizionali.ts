import type {
  ConiugeACarico,
  DettaglioAddizionali,
  FamiliareACarico,
  FiglioACarico,
  InputCalcoloStipendio,
} from '../types';
import { REGIONE_LABELS } from './regioni';

/**
 * Addizionale comunale nel formato compatto generato da data/convert_addizionali_comunali.py.
 * Le chiavi sono brevi perché il file contiene oltre 7.000 comuni.
 */
export type AddizionaleComunale = {
  n: string; // nome
  p: string; // provincia
  r: string; // regione
  e?: number; // soglia di esenzione generale
  es?: number; // soglia di esenzione generale, esclusa la soglia stessa
  // Soglie riservate a chi ha solo redditi di lavoro dipendente, assimilati o pensione
  el?: number;
  els?: number; // esclusa la soglia stessa
  // Esenzioni per famiglie con figli a carico
  ef?: Array<{
    m: number; // minimo di figli
    l: number; // limite di reddito con il minimo di figli
    i: number; // incremento del limite per ogni figlio oltre il minimo
  }>;
} & (
  | {
      a: number; // aliquota, 0 se il comune non applica l'addizionale
    }
  | {
      // scaglioni progressivi: l è il limite superiore, Infinity nell'ultimo
      s: Array<{
        l: number; // limite
        a: number; // aliquota
      }>;
    }
);

/** Aliquota unica che sostituisce gli scaglioni entro un limite di reddito */
export interface AliquotaRidottaRegionale {
  limiteReddito: number;
  aliquota: number;
  /**
   * Requisito di disabilità (art. 3, L. 104/1992): figli disabili a carico (Marche) oppure il
   * contribuente o qualsiasi familiare disabile a carico (Veneto).
   */
  requisito?: 'figliDisabili' | 'contribuenteOFamiliariDisabili';
}

/** Detrazione per figli a carico, rapportata alla percentuale e ai mesi di carico */
export interface DetrazioneFigliRegionale {
  /** Reddito massimo del contribuente; nessun limite se assente */
  limiteReddito?: number;
  /** Importo per ciascun figlio */
  importo: number;
  /** Importo aggiuntivo per ciascun figlio disabile */
  maggiorazioneDisabile?: number;
  /** Numero minimo di figli a carico perché la detrazione spetti */
  minimoFigli?: number;
  /** Spetta solo per i figli disabili */
  soloDisabili?: boolean;
  /** Spetta solo per i figli minorenni */
  soloMinorenni?: boolean;
  /** I figli non disabili contano solo se di età inferiore a questa */
  etaMassimaNonDisabili?: number;
  /**
   * Maggiorazione delle detrazioni per carichi di famiglia (art. 6, c. 5, D.Lgs. 68/2011): l'importo
   * teorico è moltiplicato per il quoziente dell'art. 12, c. 1, TUIR, come le detrazioni IRPEF
   */
  quozienteArt12?: boolean;
}

/** Regole dell'addizionale regionale */
export interface AddizionaleRegionale {
  scaglioni: Array<{ limite: number; aliquota: number }>;
  esenzione?: number;
  aliquotaRidotta?: AliquotaRidottaRegionale;
  detrazioneBase?: { sogliaReddito?: number; limiteReddito: number; importo: number };
  detrazioneSupplementare?: { sogliaReddito: number; intervalloReddito: number; importo: number };
  detrazioniFigli?: DetrazioneFigliRegionale[];
  // I redditi con imposta sostitutiva concorrono ai limiti di reddito delle agevolazioni
  redditiSostitutiviInSoglia?: boolean;
  note?: string;
}

/** Aliquote e regole locali di un anno fiscale */
export interface DatiAddizionali {
  regionali: Readonly<Record<string, AddizionaleRegionale>>;
  comunali: Readonly<Record<string, AddizionaleComunale>>;
  /** Aliquota usata quando il comune non è in elenco */
  comunaleDefault: number;
  /** Coefficiente dell'art. 12, c. 1, lett. c), TUIR, con l'aumento per ogni figlio oltre il primo */
  quozienteArt12: { base: number; incrementoPerFiglio: number };
}

export interface InputAddizionali {
  /** Reddito complessivo, base imponibile di entrambe le addizionali */
  redditoComplessivo: number;
  regione: string;
  comune: string;
  /** Figli entro il limite di reddito dell'art. 12, comma 2, TUIR */
  figliACarico: FiglioACarico[];
  /** Redditi con imposta sostitutiva, per le regioni che li contano nelle soglie */
  altriRedditiSogliaAddizionale: number;
  /** Le addizionali sono dovute solo se risulta dovuta l'IRPEF */
  irpefDovuta: boolean;
  /** Redditi solo di lavoro dipendente, assimilati o pensione, per le esenzioni comunali riservate */
  soloRedditiDiLavoro?: boolean;
  /** Contribuente con disabilità (art. 3, L. 104/1992), per l'aliquota agevolata del Veneto */
  contribuenteDisabile?: boolean;
  /** Coniuge entro il limite di reddito dell'art. 12, comma 2, TUIR */
  coniugeACarico?: ConiugeACarico;
  altroFamiliareDisabileACarico?: InputCalcoloStipendio['altroFamiliareDisabileACarico'];
}

export function calcolaAddizionali(
  input: InputAddizionali,
  dati: DatiAddizionali,
): DettaglioAddizionali {
  const regionale = calcolaAddizionaleRegionale(input, dati);
  const comunale = calcolaAddizionaleComunale(input, dati);
  const dovute = input.irpefDovuta;

  return {
    addizionaleRegionale: dovute ? regionale.addizionale : 0,
    aliquotaRegionale: dovute ? regionale.aliquotaMedia : 0,
    addizionaleComunale: dovute ? comunale.addizionale : 0,
    aliquotaComunale: dovute ? comunale.aliquota : 0,
    esenzioneComunaleApplicata: comunale.esenzioneApplicata,
    totaleAddizionali: dovute ? regionale.addizionale + comunale.addizionale : 0,
  };
}

/** Regioni selezionabili, ordinate per nome */
export function elencoRegioni({
  regionali,
}: DatiAddizionali): Array<{ codice: string; nome: string }> {
  return Object.keys(regionali)
    .filter((codice) => codice !== 'DEFAULT')
    .map((codice) => ({ codice, nome: REGIONE_LABELS[codice] ?? codice }))
    .sort((a, b) => a.nome.localeCompare(b.nome, 'it'));
}

/** Comuni della regione, ordinati per nome */
export function elencoComuni(
  { comunali }: DatiAddizionali,
  regione: string,
): ReadonlyArray<{ codice: string; nome: string }> {
  return Object.entries(comunali)
    .filter(([, comune]) => comune.r === regione)
    .map(([codice, comune]) => ({ codice, nome: comune.n }))
    .sort((a, b) => a.nome.localeCompare(b.nome, 'it'));
}

/** La regione prevede una detrazione per figli proporzionata ai mesi a carico */
export function haDetrazioneFigliRegionale(
  { regionali }: DatiAddizionali,
  regione: string,
): boolean {
  return (regionali[regione.toUpperCase()]?.detrazioniFigli?.length ?? 0) > 0;
}

/** La regione prevede un'aliquota agevolata per il contribuente o altri familiari disabili */
export function haAgevolazioneContribuenteDisabile(
  { regionali }: DatiAddizionali,
  regione: string,
): boolean {
  return (
    regionali[regione.toUpperCase()]?.aliquotaRidotta?.requisito ===
    'contribuenteOFamiliariDisabili'
  );
}

/** La regione prevede un'aliquota agevolata per i figli disabili a carico */
export function haAgevolazioneFigliDisabili(
  { regionali }: DatiAddizionali,
  regione: string,
): boolean {
  return regionali[regione.toUpperCase()]?.aliquotaRidotta?.requisito !== undefined;
}

function calcolaAddizionaleRegionale(
  input: InputAddizionali,
  { regionali, quozienteArt12 }: DatiAddizionali,
): { addizionale: number; aliquotaMedia: number } {
  const {
    redditoComplessivo: imponibile,
    regione,
    figliACarico,
    altriRedditiSogliaAddizionale,
  } = input;
  const config = regionali[regione.toUpperCase()] ?? regionali['DEFAULT'];

  if (config.esenzione !== undefined && imponibile <= config.esenzione) {
    return { addizionale: 0, aliquotaMedia: 0 };
  }

  // Reddito di riferimento per i limiti delle agevolazioni
  const redditoSoglia =
    imponibile + (config.redditiSostitutiviInSoglia ? altriRedditiSogliaAddizionale : 0);

  let addizionaleTotale = 0;
  let imponibileResiduo = imponibile;
  let limiteInferiore = 0;

  const scaglioni =
    config.aliquotaRidotta && spettaAliquotaRidotta(config.aliquotaRidotta, redditoSoglia, input)
      ? [{ limite: Infinity, aliquota: config.aliquotaRidotta.aliquota }]
      : config.scaglioni;

  for (const scaglione of scaglioni) {
    if (imponibileResiduo <= 0) break;

    const ampiezzaScaglione = scaglione.limite - limiteInferiore;
    const imponibileScaglione = Math.min(imponibileResiduo, ampiezzaScaglione);
    addizionaleTotale += imponibileScaglione * scaglione.aliquota;

    imponibileResiduo -= imponibileScaglione;
    limiteInferiore = scaglione.limite;
  }

  if (
    config.detrazioneBase &&
    redditoSoglia > (config.detrazioneBase.sogliaReddito ?? 0) &&
    redditoSoglia <= config.detrazioneBase.limiteReddito
  ) {
    addizionaleTotale -= config.detrazioneBase.importo;
  }

  if (config.detrazioneSupplementare && imponibile > config.detrazioneSupplementare.sogliaReddito) {
    const rapporto = Math.min(
      1,
      (imponibile - config.detrazioneSupplementare.sogliaReddito) /
        config.detrazioneSupplementare.intervalloReddito,
    );
    addizionaleTotale -= config.detrazioneSupplementare.importo * rapporto;
  }

  for (const regola of config.detrazioniFigli ?? []) {
    addizionaleTotale -= calcolaDetrazioneFigli(
      regola,
      redditoSoglia,
      figliACarico,
      quozienteArt12,
    );
  }

  addizionaleTotale = Math.max(0, addizionaleTotale);
  const aliquotaMedia = imponibile > 0 ? addizionaleTotale / imponibile : 0;

  return { addizionale: addizionaleTotale, aliquotaMedia };
}

function spettaAliquotaRidotta(
  { limiteReddito, requisito }: AliquotaRidottaRegionale,
  redditoSoglia: number,
  {
    figliACarico,
    contribuenteDisabile,
    coniugeACarico,
    altroFamiliareDisabileACarico,
  }: InputAddizionali,
): boolean {
  if (!(redditoSoglia <= limiteReddito)) return false;
  if (requisito === undefined) return true;

  const caricoEntroSoglia = ({
    mesiCarico = 12,
    percentualeCarico = 100,
    caricoRipartito,
  }: FamiliareACarico): boolean => {
    if (mesiCarico <= 0) return false;
    if (!caricoRipartito && percentualeCarico === 100) return true;
    const imponibileAltri = caricoRipartito?.imponibileAltriDichiaranti;
    return (
      imponibileAltri !== undefined &&
      Number.isFinite(imponibileAltri) &&
      imponibileAltri >= 0 &&
      redditoSoglia + imponibileAltri <= limiteReddito
    );
  };

  if (
    requisito === 'contribuenteOFamiliariDisabili' &&
    (contribuenteDisabile ||
      (coniugeACarico?.disabile && caricoEntroSoglia(coniugeACarico)) ||
      (altroFamiliareDisabileACarico && caricoEntroSoglia(altroFamiliareDisabileACarico)))
  ) {
    return true;
  }
  return figliACarico.some((figlio) => figlio.disabile && caricoEntroSoglia(figlio));
}

/**
 * Detrazione regionale per figli a carico. I requisiti regionali richiamano l'art. 12, comma 2,
 * TUIR, senza i limiti di età delle detrazioni IRPEF, salvo quando la regola li prevede.
 */
function calcolaDetrazioneFigli(
  regola: DetrazioneFigliRegionale,
  redditoSoglia: number,
  figliACarico: FiglioACarico[],
  quozienteArt12: DatiAddizionali['quozienteArt12'],
): number {
  if (regola.limiteReddito !== undefined && redditoSoglia > regola.limiteReddito) return 0;

  const figliRilevanti = figliACarico.filter(
    (figlio) =>
      figlio.disabile ||
      regola.etaMassimaNonDisabili === undefined ||
      figlio.eta < regola.etaMassimaNonDisabili,
  );
  if (figliRilevanti.length < (regola.minimoFigli ?? 1)) return 0;

  // Circolare AdE di liquidazione del 730: la detrazione teorica è moltiplicata per il quoziente
  // "(95.000 + incremento - reddito) / (95.000 + incremento)", calcolato sul numero di figli a carico
  let quoziente = 1;
  if (regola.quozienteArt12) {
    const coefficiente =
      quozienteArt12.base + (figliACarico.length - 1) * quozienteArt12.incrementoPerFiglio;
    quoziente = Math.max(0, (coefficiente - redditoSoglia) / coefficiente);
  }

  let detrazione = 0;
  for (const figlio of figliRilevanti) {
    if (regola.soloDisabili && !figlio.disabile) continue;
    if (regola.soloMinorenni && figlio.eta >= 18) continue;

    const importo = regola.importo + (figlio.disabile ? (regola.maggiorazioneDisabile ?? 0) : 0);
    const percentuale = (figlio.percentualeCarico ?? 100) / 100;
    const mesi = Math.min(12, Math.max(0, figlio.mesiCarico ?? 12));
    detrazione += importo * quoziente * percentuale * (mesi / 12);
  }
  return detrazione;
}

function calcolaAddizionaleComunale(
  {
    redditoComplessivo: imponibile,
    comune,
    figliACarico,
    soloRedditiDiLavoro = false,
  }: InputAddizionali,
  { comunali, comunaleDefault }: DatiAddizionali,
): { addizionale: number; aliquota: number; esenzioneApplicata: boolean } {
  const config = comunali[comune.toUpperCase()];

  if (config == null) {
    const addizionale = imponibile * comunaleDefault;
    return { addizionale, aliquota: comunaleDefault, esenzioneApplicata: false };
  }

  let sogliaEsenzione = config.e;
  if (config.ef) {
    const numeroFigli = figliACarico.filter((figlio) => (figlio.mesiCarico ?? 12) > 0).length;
    for (const { m: minimoFigli, l: limiteReddito, i: incremento } of config.ef) {
      if (numeroFigli >= minimoFigli) {
        const sogliaFigli = limiteReddito + incremento * (numeroFigli - minimoFigli);
        sogliaEsenzione = Math.max(sogliaEsenzione ?? 0, sogliaFigli);
      }
    }
  }

  if (soloRedditiDiLavoro && config.el !== undefined) {
    sogliaEsenzione = Math.max(sogliaEsenzione ?? 0, config.el);
  }
  const sogliaSotto = Math.max(config.es ?? 0, (soloRedditiDiLavoro && config.els) || 0);

  if (
    (sogliaEsenzione !== undefined && imponibile <= sogliaEsenzione) ||
    imponibile < sogliaSotto
  ) {
    const aliquotaDefault = 'a' in config ? config.a : config.s[0].a;
    return { addizionale: 0, aliquota: aliquotaDefault, esenzioneApplicata: true };
  }

  // Gestione scaglioni progressivi (es. Torino)
  if ('s' in config) {
    let addizionale = 0;
    let residuo = imponibile;
    let precedente = 0;
    let aliquotaEffettiva = 0;

    for (const scaglione of config.s) {
      const importoScaglione = Math.min(residuo, scaglione.l - precedente);
      if (importoScaglione > 0) {
        addizionale += importoScaglione * scaglione.a;
        aliquotaEffettiva = scaglione.a;
      }
      residuo -= importoScaglione;
      precedente = scaglione.l;
      if (residuo <= 0) break;
    }

    return { addizionale, aliquota: aliquotaEffettiva, esenzioneApplicata: false };
  }

  const addizionale = imponibile * config.a;

  return { addizionale, aliquota: config.a, esenzioneApplicata: false };
}
