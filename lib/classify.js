/**
 * Decision logic derived from the Iowa Dept. of Public Health
 * "Child Care Weather Watch" chart.
 *
 * Warm side (air temp >= 80°F): judged by HEAT INDEX
 *   - green:  heat index < 90
 *   - yellow: 90 <= heat index < 100
 *   - red:    heat index >= 100
 *
 * Cold side (air temp <= 40°F): judged by WIND CHILL
 *   - green:  wind chill >= 32
 *   - yellow: 13 <= wind chill < 32
 *   - red:    wind chill < 13
 *
 * In between (40 < temp < 80): comfortable — green.
 *
 * All values in °F. Inputs may be null/undefined when the weather
 * provider omits them (e.g. no heat index reported in mild weather);
 * we fall back to the air temperature itself in that case.
 */

export const LEVELS = {
  green: {
    level: 'green',
    label: 'Comfortable for outdoor play',
    short: 'Go play!',
  },
  yellow: {
    level: 'yellow',
    label: 'Caution',
    short: 'Use caution',
  },
  red: {
    level: 'red',
    label: 'Danger',
    short: 'Stay inside',
  },
};

/** Descriptive bands from the chart's side notes. */
function coldDescription(windChill) {
  if (windChill >= 30) return 'Chilly and generally uncomfortable.';
  if (windChill >= 15) return 'Cold. Dress children in layers with hats and mittens.';
  if (windChill >= 0) return 'Very cold. Limit time outdoors and watch for signs of cold stress.';
  if (windChill >= -20) return 'Bitter cold with significant risk of frostbite. Children should stay indoors.';
  if (windChill >= -60) return 'Extreme cold — frostbite is likely. Children must stay indoors.';
  return 'Frigid — exposed skin can freeze in about 1 minute. Children must stay indoors.';
}

function heatDescription(heatIndex) {
  if (heatIndex <= 80) return 'Comfortable.';
  if (heatIndex < 90) return 'Getting warm — provide water and shade breaks.';
  if (heatIndex < 100) return 'Beginning to feel uncomfortable. Shorten outdoor time, push fluids, and use shade.';
  if (heatIndex < 110) return 'Uncomfortable and may be hazardous. Outdoor play is not recommended.';
  return 'Dangerous heat. Children must stay indoors.';
}

/**
 * @param {object} input
 * @param {number} input.temperature  Air temperature, °F (required)
 * @param {number} [input.heatIndex]  Heat index, °F
 * @param {number} [input.windChill]  Wind chill, °F
 * @returns {{level:'green'|'yellow'|'red', label:string, short:string,
 *            basis:'heat index'|'wind chill'|'temperature',
 *            basisValue:number, description:string}}
 */
export function classify({ temperature, heatIndex, windChill }) {
  if (typeof temperature !== 'number' || Number.isNaN(temperature)) {
    throw new Error('temperature (°F) is required');
  }

  // Warm side — judge by heat index once air temp reaches 80°F.
  if (temperature >= 80) {
    const hi =
      typeof heatIndex === 'number' && !Number.isNaN(heatIndex)
        ? Math.max(heatIndex, temperature) // heat index is never below air temp
        : temperature;
    let level;
    if (hi >= 100) level = 'red';
    else if (hi >= 90) level = 'yellow';
    else level = 'green';
    return {
      ...LEVELS[level],
      basis: 'heat index',
      basisValue: Math.round(hi),
      description: heatDescription(hi),
    };
  }

  // Cold side — judge by wind chill once air temp drops to 40°F.
  if (temperature <= 40) {
    const wc =
      typeof windChill === 'number' && !Number.isNaN(windChill)
        ? Math.min(windChill, temperature) // wind chill is never above air temp
        : temperature;
    let level;
    if (wc < 13) level = 'red';
    else if (wc < 32) level = 'yellow';
    else level = 'green';
    return {
      ...LEVELS[level],
      basis: 'wind chill',
      basisValue: Math.round(wc),
      description: coldDescription(wc),
    };
  }

  // The comfortable middle.
  return {
    ...LEVELS.green,
    basis: 'temperature',
    basisValue: Math.round(temperature),
    description: 'Comfortable.',
  };
}
