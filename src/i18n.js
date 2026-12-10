// Multi-language text helper: the manifest and the texts shown by the code
// carry the four languages Gladys supports.
export const t = (en, fr, de, es) => ({ en, fr, de, es });

// Heat modes of the spa controller (SmartTub API values).
export const HEAT_MODE_LABELS = {
  ECONOMY: t('Economy', 'Économie', 'Sparmodus', 'Económico'),
  DAY: t('Day', 'Jour', 'Tagmodus', 'Día'),
  AUTO: t('Auto', 'Auto', 'Automatik', 'Automático'),
  READY: t('Ready', 'Prêt', 'Bereit', 'Listo'),
  REST: t('Rest', 'Repos', 'Ruhemodus', 'Reposo'),
};
