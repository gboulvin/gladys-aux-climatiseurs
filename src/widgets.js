// -----------------------------------------------------------------------------
// Dashboard widgets (SDK v0.14+, Gladys 5.1+).
//
// `ac_overview` lists every air conditioner of the account with its state, and
// carries a "Refresh" button. The content is declarative: the core renders it
// with its own theme and translations.
// -----------------------------------------------------------------------------

import { createLogger, WIDGET_COLORS } from '@gladysassistant/integration-sdk';
import { MODE_LABELS } from './devices/airConditioner.js';

const logger = createLogger({ name: 'widgets' });

export const AC_OVERVIEW_WIDGET = 'ac_overview';
const ACTIONS = { REFRESH: 'refresh' };

const OFFLINE = { en: 'Offline', fr: 'Hors ligne', de: 'Offline', es: 'Sin conexión' };
const OFF = { en: 'Off', fr: 'Éteint', de: 'Aus', es: 'Apagado' };

const pick = (labels, language) => labels[language] ?? labels.en;

// "Cooling, 24 °C (room 26.5 °C)" for a unit that is on.
function describe(summary, language) {
  if (!summary.online) {
    return { value: pick(OFFLINE, language), color: WIDGET_COLORS.DANGER };
  }
  if (!summary.power) {
    return { value: pick(OFF, language), color: WIDGET_COLORS.NEUTRAL };
  }
  const parts = [];
  if (summary.mode !== undefined) {
    parts.push(pick(MODE_LABELS[summary.mode], language));
  }
  if (summary.target !== undefined) {
    parts.push(`${summary.target} °C`);
  }
  let text = parts.join(', ') || 'On';
  if (summary.room !== undefined) {
    text += ` (${summary.room} °C)`;
  }
  return { value: text.slice(0, 40), color: WIDGET_COLORS.SUCCESS };
}

export const WIDGETS = {
  [AC_OVERVIEW_WIDGET]: {
    async get(gladys, { language = 'en', service }) {
      logger.debug(`onWidgetGet <- ${AC_OVERVIEW_WIDGET}`);
      const summaries = service.summaries(gladys).slice(0, 10);
      const components = [];
      if (summaries.length === 0) {
        components.push({
          type: 'text',
          text: {
            en: 'No air conditioner yet: check the account in the configuration.',
            fr: 'Aucun climatiseur : vérifiez le compte dans la configuration.',
            de: 'Noch keine Klimaanlage: Konto in der Konfiguration prüfen.',
            es: 'Ningún aire acondicionado: revisa la cuenta en la configuración.',
          },
        });
      } else {
        components.push({
          type: 'status',
          items: summaries.map((summary) => ({
            label: summary.name.slice(0, 40),
            icon: 'wind',
            ...describe(summary, language),
          })),
        });
      }
      components.push({
        type: 'button',
        label: { en: 'Refresh', fr: 'Rafraîchir', de: 'Aktualisieren', es: 'Actualizar' },
        icon: 'refresh-cw',
        style: 'secondary',
        action: { key: ACTIONS.REFRESH },
      });
      return { ttl_seconds: 60, components };
    },

    async action(gladys, { actionKey, service }) {
      logger.info(`onWidgetAction <- ${AC_OVERVIEW_WIDGET}.${actionKey}`);
      if (actionKey === ACTIONS.REFRESH) {
        const count = await service.refreshAll(gladys);
        return {
          en: `${count} air conditioner(s) refreshed`,
          fr: `${count} climatiseur(s) rafraîchi(s)`,
          de: `${count} Klimaanlage(n) aktualisiert`,
          es: `${count} aire(s) acondicionado(s) actualizado(s)`,
        };
      }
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
