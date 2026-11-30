import type {
  AnnoFiscale,
  DettaglioDetrazioniOneri,
  FiglioACarico,
  OnereDetraibile,
  TipoOnereDetraibile,
} from './types';

const COEFFICIENTI_FAMILIARI = [0.5, 0.7, 0.85, 1] as const;

interface RegolaOnere {
  aliquota: number;
  fuoriMassimale?: boolean;
  riduzioneReddito?: boolean;
  riduzioneFissa?: boolean;
}

const REGOLE_ONERI: Record<TipoOnereDetraibile, RegolaOnere> = {
  art15: { aliquota: 19, riduzioneReddito: true },
  mutuiDal2025: { aliquota: 19 },
  mutuiDal2022Al2024: { aliquota: 19, fuoriMassimale: true },
  mutuiFinoAl2021: { aliquota: 19, fuoriMassimale: true },
  assicurazioniFinoAl2024: { aliquota: 19, fuoriMassimale: true, riduzioneReddito: true },
  partiti: { aliquota: 26, riduzioneFissa: true },
  assicurazioniSuperbonus: { aliquota: 90, riduzioneFissa: true },
  altri: { aliquota: 0 },
};

/** Art. 16-ter TUIR: i figli fiscalmente a carico contano anche per una parte dell'anno. */
function coefficienteFamiliare(figliACarico: FiglioACarico[]): number {
  const figli = figliACarico.filter((figlio) => (figlio.mesiCarico ?? 12) > 0);
  if (figli.some((figlio) => figlio.disabile)) return 1;
  return COEFFICIENTI_FAMILIARI[Math.min(figli.length, 3)];
}

export function calcolaDetrazioniOneri(
  oneri: OnereDetraibile[],
  reddito: number,
  figliACarico: FiglioACarico[],
  anno: AnnoFiscale,
): { dettaglio: DettaglioDetrazioniOneri; detrazioneMutuiFinoAl2021: number } | undefined {
  const spese = oneri
    .map(({ tipo, spesa, aliquota }) => ({
      ...REGOLE_ONERI[tipo],
      aliquota: (tipo === 'altri' ? aliquota : REGOLE_ONERI[tipo]?.aliquota) ?? 0,
      tipo,
      spesa,
    }))
    .filter(
      ({ spesa, aliquota }) =>
        Number.isFinite(spesa) && spesa > 0 && aliquota > 0 && aliquota <= 110,
    );
  if (spese.length === 0) return undefined;

  const coefficiente = coefficienteFamiliare(figliACarico);
  const massimale =
    anno >= 2025 && reddito > 75_000 && spese.some((onere) => !onere.fuoriMassimale)
      ? {
          spesa: (reddito <= 100_000 ? 14_000 : 8_000) * coefficiente,
          coefficienteFamiliare: coefficiente,
        }
      : null;
  const quotaSpettante = Math.max(0, Math.min(1, (240_000 - reddito) / 120_000));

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
    anno >= 2026 && reddito > 200_000 ? Math.min(440, detrazioniSoggetteARiduzioneFissa) : 0;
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
