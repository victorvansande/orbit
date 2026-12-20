// Orbit, de baan zelf: de rode kern van rasterpunten met zijn uitgespaarde ogen, vijf grafietringen en op elke ring een komeet.
// Nu = dit uur, dan Vandaag, Week (maandag eerst), Maand en Jaar. De komeet staat op de hoek van wat voorbij is, vanaf 12 uur met de klok mee.
const P = (light, dark) => ({ light, dark });
const RED = P("#E70049", "#F0306A");
const LANES = [
  { name: "Nu", c: RED, r: 38 },
  { name: "Vandaag", c: P("#E3852E", "#FFB25A"), r: 66 },
  { name: "Week", c: P("#1E9397", "#129295"), r: 98 },
  { name: "Maand", c: P("#365694", "#7A9DE6"), r: 134 },
  { name: "Jaar", c: P("#2F2B43", "#C4C5E3"), r: 174 },
];

// from start.js, as it is
const DAY = 86400000;
const dayAt = (year, month, day) => Date.UTC(year, month - 1, day) / DAY;
const FORMATS = new Map(), formatOf = (locale, options) => { const key = locale + JSON.stringify(options); if (!FORMATS.has(key)) FORMATS.set(key, new Intl.DateTimeFormat(locale, options)); return FORMATS.get(key); };
const dayOf = (when, zone) => {
  if (typeof when === "string" && /^\d{4}-\d{2}-\d{2}([T ][\d:.]+)?$/.test(when)) return dayAt(+when.slice(0, 4), +when.slice(5, 7), +when.slice(8, 10));
  if (typeof when === "number" && Math.abs(when) < 1e7) return when;
  const date = new Date(typeof when === "number" && when >= 1e9 && when < 4e9 ? when * 1000 : when ?? NaN), p = {};
  if (isNaN(date)) return NaN;
  for (const { type, value } of formatOf("en-US", { timeZone: zone, year: "numeric", month: "numeric", day: "numeric" }).formatToParts(date)) p[type] = +value;
  return dayAt(p.year, p.month, p.day);
};
const partsOf = day => { const d = new Date(day * DAY); return { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, n: d.getUTCDate(), weekday: d.getUTCDay() }; };
const sayDay = (day, locale, options = { weekday: "short", month: "short", day: "numeric" }) => formatOf(locale, { ...options, timeZone: "UTC" }).format(new Date(day * DAY));
const weekNumber = day => { const thursday = day - (partsOf(day).weekday + 6) % 7 + 3; return 1 + Math.floor((thursday - dayAt(partsOf(thursday).year, 1, 1)) / 7); };
const dayOfYear = day => day - dayAt(partsOf(day).year, 1, 1) + 1;
const daysInMonth = (year, month) => partsOf(dayAt(year, month + 1, 0)).n;
const FULL = { maxWidth: "infinity", maxHeight: "infinity" };
const system = ({ ground = { light: "#FFFFFF", dark: "#1F1F1F" }, well = { light: "#F4F4F4", dark: "#2C2C2C" }, ink = { light: "#1A1A1A", dark: "#EFEFEF" }, gray = { light: "#1A1A1AB3", dark: "#EFEFEFB3" }, accent = ink, muted = { light: "#1A1A1A9E", dark: "#EFEFEF8C" } } = {}) => {
  const t = (s, font, weight, o = {}) => Text(String(s), { font, weight, color: ink, lineLimit: 1, ...o });
  return { ground, well, ink, gray, accent, muted, t, second: (s, font = 15, o = {}) => t(s, font, "regular", { color: gray, ...o }),
    root: { containerBackground: { linear: [ground, ground] }, tint: accent, color: ink, lineGap: 3, padding: 4, ...FULL } }; };

const { t, second, root, ink } = system({ ground: P("#EBE8DF", "#0F0F12"), well: P("#DFDBD0", "#1C1C22"), ink: P("#1B1B22", "#ECECF1"), gray: P("#55555F", "#A3A3AD"), accent: RED });

// Waar de tijd nu is, in de zone van de iPhone.
const moments = ctx => {
  const p = {};
  for (const { type, value } of formatOf("en-US", { timeZone: ctx.timeZone, hour: "numeric", minute: "numeric", hourCycle: "h23" }).formatToParts(new Date(ctx.now))) p[type] = +value;
  const h = p.hour % 24, m = p.minute, min = h * 60 + m, fd = min / 1440;
  const day = dayOf(ctx.now, ctx.timeZone), d = partsOf(day), wd = (d.weekday + 6) % 7, dim = daysInMonth(d.year, d.month);
  const yd = dayAt(d.year + 1, 1, 1) - dayAt(d.year, 1, 1), doy = dayOfYear(day), rest = 1440 - min;
  const days = n => (n === 1 ? "1 dag" : n + " dagen");
  const left = [60 - m + " min", rest >= 60 ? Math.floor(rest / 60) + " uur" : rest + " min", days(7 - wd), days(dim - d.n + 1), days(yd - doy + 1)];
  const k = [m / 60, fd, (wd + fd) / 7, (d.n - 1 + fd) / dim, (doy - 1 + fd) / yd];
  return { day, hour: h, lanes: LANES.map((l, i) => ({ ...l, k: Math.min(1, k[i]), left: left[i] })) };
};

// De kern: een rond raster van rode punten met twee uitgespaarde ogen. 's Nachts (23 tot 7 uur) zijn de ogen dicht: een smalle spleet.
const N = 10;
const core = (d, hour, color = RED) => {
  const asleep = hour >= 23 || hour < 7, data = [];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const inside = Math.hypot(x - 4.5, y - 4.5) <= 4.9, eye = (x === 3 || x === 6) && (asleep ? y === 4 : y === 3 || y === 4);
    data.push(inside && !eye ? 1 : null);
  }
  return Dots({ data, columns: N, gap: 0.22, shape: "circle", color, empty: "clear", width: d, height: d, label: asleep ? "De kern slaapt" : "De kern kijkt" });
};

// De baan: ringen in grafiet, een staart van drie bogen die dunner wordt, en de kop. mono: zonder kleur (toegangsscherm).
const orbit = (d, ms, mono = false) => {
  const head = Math.max(4, d * 0.045), R = d / 2 - head / 2 - 1, s = R / 174;
  const colorOf = l => (mono ? (l.name === "Nu" ? "primary" : "secondary") : l.c);
  // Paden (geen gestreepte cirkels): alle ringen in 1 pad, elke staartlaag in 1 boog. Hoeken met de klok mee vanaf 3 uur, dus 12 uur is -90.
  const rings = Path({ d: ms.lanes.flatMap(l => [["M", 0.5 + l.r * s / d, 0.5], ["A", 0.5, 0.5, l.r * s / d, 0, 360]]), stroke: { color: mono ? "secondary" : ink, opacity: mono ? 0.5 : 0.16 }, lineWidth: 1, width: d, height: d });
  const tail = (l, r, len, w, o) => { const to = l.k * 360 - 90, from = Math.max(-90, to - len * 360), a = from * Math.PI / 180;
    return Path({ d: [["M", 0.5 + r / d * Math.cos(a), 0.5 + r / d * Math.sin(a)], ["A", 0.5, 0.5, r / d, from, Math.max(from + 0.01, to)]], stroke: { color: colorOf(l), opacity: o }, lineWidth: w, lineCap: "round", width: d, height: d }); };
  const say = ms.lanes.map(l => l.name + " nog " + l.left).join(", ");
  return ZStack({ width: d, height: d, label: "Orbit: " + say },
    rings,
    ms.lanes.map(l => { const r = l.r * s, a = 2 * Math.PI * l.k, len = Math.min(0.12, 14 / (2 * Math.PI * r) * 3);
      return [tail(l, r, len, head * 0.25, 0.3), tail(l, r, len * 0.55, head * 0.5, 0.55), tail(l, r, len * 0.22, head * 0.8, 0.9),
        Circle({ fill: colorOf(l), width: head, height: head, offset: { x: r * Math.sin(a), y: -r * Math.cos(a) } })]; }),
    core(Math.round(21 * s * 2), ms.hour, mono ? "primary" : RED));
};

// De legende: een stip in de kleur, de naam, wat er nog rest.
const legend = (ms, font, h, w) => VStack({ align: "leading", spacing: 0, width: w },
  ms.lanes.map(l => HStack({ spacing: 8, height: h, width: w },
    Circle({ fill: l.c, width: 8, height: 8 }),
    t(l.name, font, l.name === "Nu" ? "semibold" : "regular", { maxWidth: "infinity", frameAlign: "leading" }),
    second("nog " + l.left, font, { fixedSize: true, monospacedDigit: true }))));
const dateLine = ms => sayDay(ms.day, "nl-BE", { weekday: "long", day: "numeric", month: "long" }) + " · week " + weekNumber(ms.day);

widget = {
  layout: 2,
  initialState: {},
  refreshMinutes: 60,
  timeline(ctx) {   // elke 10 minuten een beeld vooruit, zodat de kometen meedraaien
    const start = Math.floor(ctx.now / 600000) * 600000;
    return Array.from({ length: 16 }, (_, i) => ({ at: start + (i + 1) * 600000 + 1000, state: {} }));
  },
  render(ctx) {
    const f = ctx.family, W = ctx.width, H = ctx.height, ms = moments(ctx), card = { ...root, spacing: 0 };
    if (f === "small") return ZStack(card, orbit(H - 40, ms));
    if (f === "medium") return HStack({ ...card, spacing: 24, align: "center" }, orbit(H - 40, ms), legend(ms, 13, 24.4, W - 40 - 24 - (H - 40)));
    if (f === "extraWide") { const d = H - 40, w = W - 40 - 32 - d;
      return HStack({ ...card, spacing: 32, align: "top" }, orbit(d, ms), VStack({ align: "leading", spacing: 16, width: w, maxHeight: "infinity" }, second(dateLine(ms), 15), Spacer({ minLength: 0 }), legend(ms, 15, 44, w))); }
    const xl = f === "extraLarge", rowH = xl ? 34 : 22, font = xl ? 15 : 13, d = Math.min(W - 40, H - 40 - (xl ? 18 : 16) - 16 - 5 * rowH - 16);
    return VStack({ ...card, spacing: 16, align: "center" }, orbit(d, ms),
      VStack({ align: "leading", spacing: 4, width: W - 40 }, second(dateLine(ms), font), legend(ms, font, rowH, W - 40)));
  },
  extraWide: ctx => widget.render(ctx),
  lockScreen: {
    circular: ctx => orbit(58, moments(ctx), true),
    rectangular: ctx => { const l = moments(ctx).lanes; return VStack({ align: "leading", spacing: 0, maxWidth: "infinity", frameAlign: "leading" },
      Text("Vandaag nog " + l[1].left, { font: 15, weight: "semibold", lineLimit: 1, minScale: 0.6 }), Text("Week nog " + l[2].left, { font: 15, lineLimit: 1, minScale: 0.6 }),
      Text("Maand nog " + l[3].left, { font: 15, lineLimit: 1, minScale: 0.6 })); },
    inline: ctx => Text("Vandaag nog " + moments(ctx).lanes[1].left, { lineLimit: 1 }),
  },
};
