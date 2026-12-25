import type { ParametriOneriDetraibili } from './parametri/types';
import type { DettaglioDetrazioniOneri, FiglioACarico, OnereDetraibile } from './types';

/** Art. 16-ter TUIR: i figli fiscalmente a carico contano anche per una parte dell'anno. */
function coefficienteFamiliare(
  figliACarico: FiglioACarico[],
  coefficienti: readonly number[],
): number {
  const figli = figliACarico.filter((figlio) => (figlio.mesiCarico ?? 12) > 0);
  if (figli.some((figlio) => figlio.disabile)) return 1;
  return coefficienti[Math.min(figli.length, coefficienti.length - 1)];
}

export function calcolaDetrazioniOneri(
  oneri: OnereDetraibile[],
  reddito: number,
  figliACarico: FiglioACarico[],
  parametri: ParametriOneriDetraibili,
): { dettaglio: DettaglioDetrazioniOneri; detrazioneMutuiFinoAl2021: number } | undefined {
  const spese = oneri
    .map(({ tipo, spesa, aliquota }) => ({
      ...parametri.regole[tipo],
      aliquota: (tipo === 'altri' ? aliquota : parametri.regole[tipo]?.aliquota) ?? 0,
      tipo,
      spesa,
    }))
    .filter(
      ({ spesa, aliquota }) =>
        Number.isFinite(spesa) && spesa > 0 && aliquota > 0 && aliquota <= 110,
    );
  if (spese.length === 0) return undefined;

  const coefficiente = coefficienteFamiliare(
    figliACarico,
    parametri.massimale.coefficientiFamiliari,
  );
  const spesaMassima =
    parametri.massimale.fasce.find((fascia) => reddito <= fascia.limiteReddito)?.spesa ?? 0;
  const massimale =
    reddito > parametri.massimale.sogliaReddito && spese.some((onere) => !onere.fuoriMassimale)
      ? {
          spesa: spesaMassima * coefficiente,
          coefficienteFamiliare: coefficiente,
        }
      : null;
  const { oltre, finoA } = parametri.riduzioneReddito;
  const quotaSpettante = Math.max(0, Math.min(1, (finoA - reddito) / (finoA - oltre)));

  // Ordine della precompilata per il massimale. A parità di aliquota si imputano prima
  // gli oneri che conservano l'intera detrazione (es. mutui dal 2025).
  spese.sort(
    (a, b) =>
      b.aliquota - a.aliquota || Number(!!a.riduzioneReddito) - Number(!!b.riduzioneReddito),
  );

  let spesaDisponibile = massimale?.spesa ?? Infinity;
  let detrazioneIniziale = 0;
  let riduzioneMassimale = 0;
  let riduzioneReddito = 0;
  let detrazioniSoggetteARiduzioneFissa = 0;
  let detrazionePrimaDellaRiduzioneFissa = 0;
  let detrazioneMutuiFinoAl2021 = 0;

  for (const onere of spese) {
    const aliquota = onere.aliquota / 100;
    detrazioneIniziale += onere.spesa * aliquota;

    const spesaAmmessa = onere.fuoriMassimale
      ? onere.spesa
      : Math.min(onere.spesa, spesaDisponibile);
    if (!onere.fuoriMassimale) spesaDisponibile -= spesaAmmessa;
    riduzioneMassimale += (onere.spesa - spesaAmmessa) * aliquota;

    const detrazioneDopoMassimale = spesaAmmessa * aliquota;
    const detrazioneDopoReddito =
      detrazioneDopoMassimale * (onere.riduzioneReddito ? quotaSpettante : 1);
    riduzioneReddito += detrazioneDopoMassimale - detrazioneDopoReddito;
    detrazionePrimaDellaRiduzioneFissa += detrazioneDopoReddito;
    if (onere.aliquota === 19 || onere.riduzioneFissa) {
      detrazioniSoggetteARiduzioneFissa += detrazioneDopoReddito;
    }
    if (onere.tipo === 'mutuiFinoAl2021') detrazioneMutuiFinoAl2021 += detrazioneDopoReddito;
  }

  // Art. 16-ter, comma 5-bis (L. 199/2025): una sola riduzione sul totale degli oneri interessati.
  const riduzioneFissa =
    reddito > parametri.riduzioneFissa.sogliaReddito
      ? Math.min(parametri.riduzioneFissa.importo, detrazioniSoggetteARiduzioneFissa)
      : 0;
  return {
    dettaglio: {
      detrazioneIniziale,
      massimale,
      riduzioneMassimale,
      riduzioneReddito,
      riduzioneFissa,
      detrazioneSpettante: detrazionePrimaDellaRiduzioneFissa - riduzioneFissa,
    },
    detrazioneMutuiFinoAl2021,
  };
}
