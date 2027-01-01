// The small true things a calendar leaf carries: the sun over Patiala, the moon, where we are in the semester.
import { daysBetween, clock } from '../../core/app.js';

const LAT = 30.34, LON = 76.39, rad = Math.PI / 180;

// Sunrise and sunset in minutes of the Indian day (NOAA's equations, good to about a minute).
export function sun(iso) {
  const n = daysBetween('2000-01-01', iso) + .5 - LON / 360 - .5, M = (357.5291 + .98560028 * n) % 360, C = 1.9148 * Math.sin(M * rad) + .02 * Math.sin(2 * M * rad) + .0003 * Math.sin(3 * M * rad);
  const l = (M + C + 180 + 102.9372) % 360, noon = n + .0053 * Math.sin(M * rad) - .0069 * Math.sin(2 * l * rad), dec = Math.asin(Math.sin(l * rad) * Math.sin(23.44 * rad));
  const w = Math.acos((Math.sin(-.833 * rad) - Math.sin(LAT * rad) * Math.sin(dec)) / (Math.cos(LAT * rad) * Math.cos(dec))) / rad / 360;
  const base = daysBetween('2000-01-01', iso), mins = j => (j + .5 - base) * 1440 + 330;
  return { up: mins(noon - w), noon: mins(noon), down: mins(noon + w) };
}

// 'full' or 'new' on the Indian date when that happens, otherwise null. Mean lunation with the larger corrections.
export function moon(iso) {
  const day = Date.parse(iso + 'T00:00:00Z') / 864e5 + 2440587.5 - 330 / 1440;
  for (const [phase, name] of [[0, 'new'], [.5, 'full']]) {
    const k = Math.round((day - 2451550.1) / 29.530588861 - phase) + phase;
    for (const q of [k, k + 1, k - 1]) {
      const T = q / 1236.85, M = (2.5534 + 29.1053567 * q) * rad, Mp = (201.5643 + 385.81693528 * q) * rad, F = (160.7108 + 390.67050284 * q) * rad;
      const j = 2451550.09766 + 29.530588861 * q + .00015437 * T * T - .4068 * Math.sin(Mp) + .1727 * Math.sin(M) + .0161 * Math.sin(2 * Mp) + .0104 * Math.sin(2 * F) + .0074 * Math.sin(Mp - M) - .0051 * Math.sin(Mp + M) + .0021 * Math.sin(2 * M);
      if (j >= day && j < day + 1) return name;
    }
  }
  return null;
}
export const sunLine = iso => { const s = sun(iso); return `Sun up ${clock(Math.round(s.up)).text}, down ${clock(Math.round(s.down)).text}`; };
