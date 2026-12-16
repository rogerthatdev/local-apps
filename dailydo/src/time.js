export const START = 8 * 60;      // 8 AM
export const DEFAULT_END = 18 * 60; // 6 PM
export const LATE_END = 20 * 60;    // 8 PM, only when something runs past 6
export const SLOT = 36;             // px per 30 minutes

export const VIBES = [
  { n: 'Deep work', c: '#2f6fe4' },
  { n: 'Focus', c: '#8b5cf6' },
  { n: 'Creative', c: '#e0479e' },
  { n: 'Admin', c: '#e08a00' },
  { n: 'Meetings', c: '#e0452f' },
  { n: 'Recharge', c: '#159a6c' },
];
export const BLOCK_LENGTHS = [15, 30, 45, 60, 90, 120, 180];
export const VIBE_LENGTHS = [80, 160, 240];

const pad = (n) => String(n).padStart(2, '0');
export const keyOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
export const hourLabel = (m) => `${Math.floor(m / 60) % 12 || 12}${m % 60 ? ':' + pad(m % 60) : ''}`;
export const fmt = (m) => `${Math.floor(m / 60) % 12 || 12}:${pad(m % 60)}`;
export const dur = (n) => (n < 60 ? `${n}m` : `${Math.floor(n / 60)}h${n % 60 ? ' ' + (n % 60) + 'm' : ''}`);
export const uid = (p) => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
export const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export const startOptions = () => {
  const out = [];
  for (let m = START; m < LATE_END; m += 15) out.push(m);
  return out;
};
