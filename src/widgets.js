// -----------------------------------------------------------------------------
// Dashboard widgets (manifest `widgets`). Each entry of WIDGETS is keyed by the
// widget `key` and exposes `get` (content, registered with onWidgetGet) and
// `action` (a tapped button, registered with onWidgetAction). Contents are
// declarative: the core renders them with its own theme and translations.
// -----------------------------------------------------------------------------

import { createLogger, WIDGET_COLORS } from '@gladysassistant/integration-sdk';
import { FEATURE, spaExternalId, spaIdOf, statesOf } from './devices/spa.js';
import { HEAT_MODES } from './smarttub.js';
import { HEAT_MODE_LABELS, t } from './i18n.js';

const logger = createLogger({ name: 'widgets' });

export const SPA_STATUS_WIDGET = 'spa_status';
const ACTIONS = { SET_HEAT_MODE: 'set_heat_mode', REFRESH: 'refresh' };

const yesNo = (on) => ({
  value: on ? t('Yes', 'Oui', 'Ja', 'Sí') : t('No', 'Non', 'Nein', 'No'),
  color: on ? WIDGET_COLORS.SUCCESS : WIDGET_COLORS.NEUTRAL,
});

function buttons(spaDevice) {
  const params = { device: spaDevice };
  return [
    {
      type: 'button',
      label: t('Heat mode', 'Mode de chauffe', 'Heizmodus', 'Modo de calor'),
      icon: 'thermometer',
      style: 'secondary',
      action: {
        key: ACTIONS.SET_HEAT_MODE,
        params,
        fields: [
          {
            key: 'mode',
            type: 'select',
            label: t('Heat mode', 'Mode de chauffe', 'Heizmodus', 'Modo de calor'),
            required: true,
            options: HEAT_MODES.map((value) => ({ value, label: HEAT_MODE_LABELS[value] })),
          },
        ],
      },
    },
    {
      type: 'button',
      label: t('Refresh', 'Actualiser', 'Aktualisieren', 'Actualizar'),
      icon: 'refresh-cw',
      style: 'secondary',
      action: { key: ACTIONS.REFRESH, params },
    },
  ];
}

export const WIDGETS = {
  [SPA_STATUS_WIDGET]: {
    async get(gladys, { settings, client }) {
      logger.debug(`onWidgetGet <- ${SPA_STATUS_WIDGET}`);
      const spaDevice = String(settings?.device ?? '');
      const spaId = spaIdOf(gladys, spaDevice);
      if (spaId === null) {
        return {
          ttl_seconds: 60,
          components: [
            {
              type: 'text',
              text: t(
                'Choose a spa in the widget settings.',
                'Choisissez un spa dans les réglages du widget.',
                'Wählen Sie in den Widget-Einstellungen einen Spa.',
                'Elija un spa en los ajustes del widget.',
              ),
            },
          ],
        };
      }
      const feature = (key) => `${spaExternalId(gladys, spaId)}:${key}`;
      const components = [
        // Live tiles: they follow the published states, no TTL involved.
        {
          type: 'value',
          label: t('Water', 'Eau', 'Wasser', 'Agua'),
          icon: 'droplet',
          device_feature: feature(FEATURE.WATER_TEMPERATURE),
        },
        {
          type: 'value',
          label: t('Target', 'Consigne', 'Soll', 'Objetivo'),
          icon: 'thermometer',
          device_feature: feature(FEATURE.TARGET_TEMPERATURE),
        },
      ];
      try {
        const status = await client.getStatus(spaId);
        const active = status.pumps.filter((pump) => pump.state !== 'OFF').length;
        components.push({
          type: 'status',
          items: [
            {
              label: t('Online', 'En ligne', 'Online', 'En línea'),
              icon: 'wifi',
              ...yesNo(status.online),
            },
            {
              label: t('Heating', 'Chauffe', 'Heizung', 'Calefacción'),
              icon: 'zap',
              ...yesNo(status.heating),
            },
            {
              label: t('Filtration', 'Filtration', 'Filtration', 'Filtración'),
              icon: 'filter',
              ...yesNo(status.filtering),
            },
            {
              label: t('Heat mode', 'Mode de chauffe', 'Heizmodus', 'Modo de calor'),
              icon: 'sliders',
              value: HEAT_MODE_LABELS[status.heatMode] ?? String(status.heatMode ?? '-'),
              color: WIDGET_COLORS.INFO,
            },
            {
              label: t('Jets running', 'Jets actifs', 'Aktive Düsen', 'Chorros activos'),
              icon: 'wind',
              value: active,
              color: active > 0 ? WIDGET_COLORS.SUCCESS : WIDGET_COLORS.NEUTRAL,
            },
          ],
        });
      } catch (err) {
        logger.warn(`Widget status unavailable: ${err.message}`);
        components.push({
          type: 'status',
          items: [
            {
              label: t('SmartTub cloud', 'Cloud SmartTub', 'SmartTub-Cloud', 'Nube SmartTub'),
              icon: 'cloud-off',
              value: t('Unavailable', 'Indisponible', 'Nicht verfügbar', 'No disponible'),
              color: WIDGET_COLORS.DANGER,
            },
          ],
        });
      }
      components.push(...buttons(spaExternalId(gladys, spaId)));
      return { ttl_seconds: 60, components };
    },

    async action(gladys, { actionKey, params, values, client }) {
      logger.info(`onWidgetAction <- ${SPA_STATUS_WIDGET}.${actionKey}`);
      const spaId = spaIdOf(gladys, String(params?.device ?? ''));
      if (spaId === null) {
        throw new Error('Unknown spa');
      }
      if (actionKey === ACTIONS.SET_HEAT_MODE) {
        const status = await client.setHeatMode(spaId, String(values?.mode));
        return HEAT_MODE_LABELS[status.heatMode]
          ? {
              en: `Heat mode: ${HEAT_MODE_LABELS[status.heatMode].en}`,
              fr: `Mode de chauffe : ${HEAT_MODE_LABELS[status.heatMode].fr}`,
              de: `Heizmodus: ${HEAT_MODE_LABELS[status.heatMode].de}`,
              es: `Modo de calor: ${HEAT_MODE_LABELS[status.heatMode].es}`,
            }
          : undefined;
      }
      if (actionKey === ACTIONS.REFRESH) {
        const status = await client.getStatus(spaId, { fresh: true });
        await gladys.publishChangedStates(statesOf(gladys, spaId, status));
        return t('Spa refreshed.', 'Spa actualisé.', 'Spa aktualisiert.', 'Spa actualizado.');
      }
      // Throwing acks the action as failed: the message reaches the user.
      throw new Error(`Unknown widget action: ${actionKey}`);
    },
  },
};

/** Ask the core to re-pull every widget now instead of waiting for the TTL. */
export function refreshWidgets(gladys) {
  for (const key of Object.keys(WIDGETS)) {
    gladys.requestWidgetRefresh(key);
  }
}
