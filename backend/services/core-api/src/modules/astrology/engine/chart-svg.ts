/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Module — Kundli SVG Chart Renderers (North & South Indian)
 * Ported from astrology-api reference: functions/api/chart/svg.js
 */

export interface BhavCell {
  rashi: number;
  planets: string[];
}

function escapeXml(text: string): string {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

export function drawNorthIndianChart(bhavs: BhavCell[], size = 600): string {
  const half = size / 2;
  const padding = 20;
  const w = size - padding * 2;
  const q = w / 2;
  const cx = size / 2;
  const cy = size / 2;

  let svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="100%" height="100%" preserveAspectRatio="xMidYMid meet">` +
    `<style>` +
    `.line { stroke: #d97706; stroke-width: 2; fill: none; }` +
    `.bg { fill: #fffbeb; }` +
    `.text-planet { font-family: 'Arial', sans-serif; font-size: 14px; font-weight: bold; fill: #1e3a8a; text-anchor: middle; dominant-baseline: middle; }` +
    `.text-rashi { font-family: 'Arial', sans-serif; font-size: 16px; font-weight: bold; fill: #b91c1c; opacity: 0.6; text-anchor: middle; }` +
    `</style>` +
    `<rect width="${size}" height="${size}" class="bg" />`;

  svg +=
    `<rect x="${padding}" y="${padding}" width="${w}" height="${w}" class="line" />` +
    `<line x1="${padding}" y1="${padding}" x2="${size - padding}" y2="${size - padding}" class="line" />` +
    `<line x1="${size - padding}" y1="${padding}" x2="${padding}" y2="${size - padding}" class="line" />` +
    `<line x1="${cx}" y1="${padding}" x2="${size - padding}" y2="${cy}" class="line" />` +
    `<line x1="${size - padding}" y1="${cy}" x2="${cx}" y2="${size - padding}" class="line" />` +
    `<line x1="${cx}" y1="${size - padding}" x2="${padding}" y2="${cy}" class="line" />` +
    `<line x1="${padding}" y1="${cy}" x2="${cx}" y2="${padding}" class="line" />`;

  const centers = [
    { x: cx, y: cy - q / 2 }, // 1st
    { x: cx - q / 2, y: cy - q + q / 4 }, // 2nd
    { x: cx - q + q / 4, y: cy - q / 2 }, // 3rd
    { x: cx - q / 2, y: cy }, // 4th
    { x: cx - q + q / 4, y: cy + q / 2 }, // 5th
    { x: cx - q / 2, y: cy + q - q / 4 }, // 6th
    { x: cx, y: cy + q / 2 }, // 7th
    { x: cx + q / 2, y: cy + q - q / 4 }, // 8th
    { x: cx + q - q / 4, y: cy + q / 2 }, // 9th
    { x: cx + q / 2, y: cy }, // 10th
    { x: cx + q - q / 4, y: cy - q / 2 }, // 11th
    { x: cx + q / 2, y: cy - q + q / 4 }, // 12th
  ];

  const numPositions = [
    { x: cx, y: cy - q + 20 },
    { x: cx - q / 2 - 10, y: cy - q + 10 },
    { x: cx - q + 10, y: cy - q / 2 - 10 },
    { x: cx - q + 20, y: cy },
    { x: cx - q + 10, y: cy + q / 2 + 10 },
    { x: cx - q / 2 - 10, y: cy + q - 10 },
    { x: cx, y: cy + q - 20 },
    { x: cx + q / 2 + 10, y: cy + q - 10 },
    { x: cx + q - 10, y: cy + q / 2 + 10 },
    { x: cx + q - 20, y: cy },
    { x: cx + q - 10, y: cy - q / 2 - 10 },
    { x: cx + q / 2 + 10, y: cy - q + 10 },
  ];

  for (let i = 0; i < 12; i++) {
    const bhav = bhavs[i];
    if (!bhav) continue;

    svg += `<text x="${numPositions[i].x}" y="${numPositions[i].y}" class="text-rashi">${bhav.rashi}</text>`;

    const planetCount = bhav.planets.length;
    bhav.planets.forEach((p, idx) => {
      const offset = (idx - (planetCount - 1) / 2) * 16;
      svg += `<text x="${centers[i].x}" y="${centers[i].y + offset}" class="text-planet">${escapeXml(p)}</text>`;
    });
  }

  svg += `</svg>`;
  return svg;
}

const RASHI_NAMES_HINDI = ['', 'मेष', 'वृषभ', 'मिथुन', 'कर्क', 'सिंह', 'कन्या', 'तुला', 'वृश्चिक', 'धनु', 'मकर', 'कुंभ', 'मीन'];

const RASHI_GRID: Record<number, { x: number; y: number }> = {
  12: { x: 0, y: 0 }, 1: { x: 1, y: 0 }, 2: { x: 2, y: 0 }, 3: { x: 3, y: 0 },
  11: { x: 0, y: 1 }, 4: { x: 3, y: 1 },
  10: { x: 0, y: 2 }, 5: { x: 3, y: 2 },
  9: { x: 0, y: 3 }, 8: { x: 1, y: 3 }, 7: { x: 2, y: 3 }, 6: { x: 3, y: 3 },
};

export function drawSouthIndianChart(bhavs: BhavCell[], size = 600): string {
  const padding = 20;
  const w = size - padding * 2;
  const q = w / 4;

  let svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${size} ${size}" width="100%" height="100%" preserveAspectRatio="xMidYMid meet">` +
    `<style>` +
    `.line { stroke: #d97706; stroke-width: 2; fill: none; }` +
    `.bg { fill: #fffbeb; }` +
    `.box-bg { fill: #ffffff; stroke: #d97706; stroke-width: 1; }` +
    `.text-planet { font-family: 'Arial', sans-serif; font-size: 14px; font-weight: bold; fill: #1e3a8a; text-anchor: middle; dominant-baseline: middle; }` +
    `.text-rashi { font-family: 'Arial', sans-serif; font-size: 12px; font-weight: bold; fill: #b91c1c; opacity: 0.6; text-anchor: start; }` +
    `.text-asc { font-family: 'Arial', sans-serif; font-size: 14px; font-weight: bold; fill: #047857; text-anchor: end; }` +
    `</style>` +
    `<rect width="${size}" height="${size}" class="bg" />`;

  for (let r = 1; r <= 12; r++) {
    const pos = RASHI_GRID[r];
    const bx = padding + pos.x * q;
    const by = padding + pos.y * q;
    svg += `<rect x="${bx}" y="${by}" width="${q}" height="${q}" class="box-bg" />`;
    svg += `<text x="${bx + 5}" y="${by + 15}" class="text-rashi">${RASHI_NAMES_HINDI[r]}</text>`;
  }

  const rashiData: Record<number, { planets: string[]; isLagna: boolean }> = {};
  for (let i = 1; i <= 12; i++) rashiData[i] = { planets: [], isLagna: false };

  let lagnaRashi = 1;
  for (let i = 0; i < 12; i++) {
    const b = bhavs[i];
    if (i === 0) lagnaRashi = b.rashi;
    if (b) rashiData[b.rashi].planets.push(...b.planets);
  }
  rashiData[lagnaRashi].isLagna = true;

  for (let r = 1; r <= 12; r++) {
    const pos = RASHI_GRID[r];
    const bx = padding + pos.x * q;
    const by = padding + pos.y * q;
    const cx = bx + q / 2;
    const cy = by + q / 2;

    if (rashiData[r].isLagna) {
      svg += `<text x="${bx + q - 5}" y="${by + 15}" class="text-asc">ल.</text>`;
    }

    const pList = rashiData[r].planets;
    const pCount = pList.length;
    pList.forEach((p, idx) => {
      const offset = (idx - (pCount - 1) / 2) * 16;
      svg += `<text x="${cx}" y="${cy + offset}" class="text-planet">${escapeXml(p)}</text>`;
    });
  }

  svg += `</svg>`;
  return svg;
}