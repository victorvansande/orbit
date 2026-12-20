// Orbit, als widget: vijf banen voor Nu (dit uur), Vandaag, Week, Maand en Jaar. De komeet op elke baan staat waar de tijd nu is.
// Daarnaast een sterrenteller: elke keer dat je iets afrondt, tik je een ster erbij (met ongedaan maken).
const P = (light, dark) => ({ light, dark });
const RED = P("#E70049", "#F0306A");
const LANES = [
  { name: "Nu", c: RED },
  { name: "Vandaag", c: P("#E3852E", "#FFB25A") },
  { name: "Week", c: P("#1E9397", "#129295") },
  { name: "Maand", c: P("#365694", "#7A9DE6") },
  { name: "Jaar", c: P("#2F2B43", "#C4C5E3") },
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
    hero: (label, value, font = 34, o = {}) => VStack({ align: "leading", spacing: 2 }, t(label, 15, "regular", { color: gray }), t(value, font, "bold", { contentTransition: "numericText", accentable: true, ...o })),
    root: { containerBackground: { linear: [ground, ground] }, tint: accent, color: ink, lineGap: 3, padding: 4, ...FULL } }; };

const { t, second, hero, root, ink, ground } = system({ ground: P("#EBE8DF", "#0F0F12"), well: P("#DFDBD0", "#1C1C22"), ink: P("#1B1B22", "#ECECF1"), gray: P("#55555F", "#A3A3AD"), accent: RED, muted: P("#6B6B74", "#8A8A94") });
const key = (ms, tz) => formatOf("en-CA", { timeZone: tz }).format(new Date(ms));
const stars = ctx => (ctx.state.day === key(ctx.now, ctx.timeZone) ? ctx.state.n : 0);

// Waar de tijd nu is, in de zone van de iPhone. Elke baan: deel dat voorbij is (k) en wat er nog rest.
const moments = ctx => {
  const p = {};
  for (const { type, value } of formatOf("en-US", { timeZone: ctx.timeZone, hour: "numeric", minute: "numeric", hourCycle: "h23" }).formatToParts(new Date(ctx.now))) p[type] = +value;
  const h = p.hour % 24, m = p.minute, min = h * 60 + m, fd = min / 1440;
  const day = dayOf(ctx.now, ctx.timeZone), d = partsOf(day), wd = (d.weekday + 6) % 7, dim = daysInMonth(d.year, d.month);
  const yd = dayAt(d.year + 1, 1, 1) - dayAt(d.year, 1, 1), doy = dayOfYear(day), rest = 1440 - min;
  const days = n => [n + " d", n === 1 ? "1 dag" : n + " dagen"];
  const left = [[60 - m + " min", 60 - m + " min"], rest >= 60 ? [Math.floor(rest / 60) + " u", Math.floor(rest / 60) + " uur"] : [rest + " min", rest + " min"],
    days(7 - wd), days(dim - d.n + 1), days(yd - doy + 1)];
  const k = [m / 60, fd, (wd + fd) / 7, (d.n - 1 + fd) / dim, (doy - 1 + fd) / yd];
  return LANES.map((l, i) => ({ ...l, k: Math.min(1, k[i]), short: left[i][0], long: left[i][1] }));
};

// Een baan: een dunne grafietlijn, het afgelegde stuk in de kleur, een taps toelopende staart en de kop.
const lane = (c, k, w, h) => {
  const x = k * (w - h), tail = Math.min(x + h / 2, h * 6);
  return ZStack({ align: "leading", width: w, height: h },
    Capsule({ fill: { color: ink, opacity: 0.15 }, width: w, height: 2 }),
    Capsule({ fill: { color: c, opacity: 0.35 }, width: Math.max(2, x + h / 2), height: 2 }),
    tail > 2 ? Path({ d: [["M", 0, 0.5], ["L", 1, 0.18], ["L", 1, 0.82], ["Z"]], fill: { linear: [{ color: c, opacity: 0 }, c], from: "leading", to: "trailing" }, width: tail, height: h, offset: { x: x + h / 2 - tail, y: 0 } }) : null,
    Circle({ fill: c, width: h, height: h, offset: { x, y: 0 } }));
};
const say = ms => ms.map(l => l.name + " nog " + l.long).join(", ");
const lanesBare = (ms, w, h, gap) => VStack({ spacing: gap, width: w, label: say(ms) }, ms.map(l => lane(l.c, l.k, w, h)));

const starIcon = (font, color) => Icon("star-four", { font, style: "fill", color });
const addBtn = (w, h, word) => Button({ action: "add" }, word
  ? HStack({ spacing: 6, width: w, height: h, background: ink, clip: "capsule" }, starIcon(17, ground), t(word, 15, "semibold", { color: ground, padding: { trailing: 4 } }))
  : ZStack({ width: w, height: h, background: ink, clip: "capsule" }, Icon("star-four", { font: 17, style: "fill", color: ground, label: "Ster erbij" })), { label: "Ster erbij" });
const undoBtn = (ctx, side) => Button({ action: "undo", hidden: !ctx.state.last || stars(ctx) === 0 },
  Icon("arrow-bend-up-left", { label: "Ongedaan maken", font: 17, weight: "semibold", color: ink, width: side, height: side, border: { color: { color: ink, opacity: 0.2 }, width: 1 }, clip: "circle" }));

widget = {
  layout: 2,
  initialState: { day: "", n: 0, last: 0, log: {} },
  refreshMinutes: 60,
  timeline(ctx) {   // elke 10 minuten een beeld vooruit, zodat de kometen meeschuiven
    const start = Math.floor(ctx.now / 600000) * 600000;
    return Array.from({ length: 16 }, (_, i) => ({ at: start + (i + 1) * 600000 + 1000, state: {} }));
  },
  actions: {
    add(ctx) { const s = ctx.state, k = key(ctx.now, ctx.timeZone); if (s.day !== k) { s.day = k; s.n = 0; } s.n += 1; s.last = 1; s.log = Object.fromEntries([...Object.entries(s.log).filter(([d]) => d !== k).slice(-40), [k, s.n]]); },
    undo(ctx) { const s = ctx.state, k = key(ctx.now, ctx.timeZone); if (s.day !== k) return; s.n = Math.max(0, s.n - s.last); s.last = 0; s.log = { ...s.log, [k]: s.n }; },
  },
  render(ctx) {
    const f = ctx.family, W = ctx.width, H = ctx.height, n = stars(ctx), ms = moments(ctx);
    const card = { ...root, spacing: 0, align: "leading" }, gap = Spacer({ minLength: 8 });
    if (f === "small") return VStack(card,
      HStack({ spacing: 8, align: "top" }, VStack({ align: "leading", spacing: 2, maxWidth: "infinity", frameAlign: "leading" }, second("Sterren"), HStack({ spacing: 6, align: "center" }, t(n, 34, "bold", { contentTransition: "numericText", accentable: true }), starIcon(17, RED))),
        HStack({ margin: { top: -4, trailing: -4 } }, undoBtn(ctx, 32))),
      gap,
      HStack({ spacing: 12, align: "bottom", margin: { trailing: -4, bottom: -4 } }, lanesBare(ms, W - 100, 4, 4.5), addBtn(52, 40)));

    // Baan met naam en wat er nog rest.
    const today = dayOf(ctx.now, ctx.timeZone), wd = (partsOf(today).weekday + 6) % 7, monday = today - wd;
    const v = day => (day === today ? n : day > today ? 0 : ctx.state.log[key(day * DAY + DAY / 2, "UTC")] ?? 0);
    const weekTotal = Array.from({ length: 7 }, (_, i) => v(monday + i)).reduce((a, b) => a + b, 0);
    const sterren = x => (x === 1 ? "1 ster" : x + " sterren");
    const dateLine = sayDay(today, "nl-BE", { weekday: "long", day: "numeric", month: "long" }) + " · week " + weekNumber(today);
    const row = (l, font, h, cw, nameW, valW, lh) => HStack({ spacing: 8, height: h, width: cw, frameAlign: "leading" },
      t(l.name, font, l.name === "Nu" ? "semibold" : "regular", { width: nameW, frameAlign: "leading" }), lane(l.c, l.k, cw - nameW - valW - 16, lh), second(valW > 60 ? l.long : l.short, font, { width: valW, frameAlign: "trailing", monospacedDigit: true }));
    const rows = (font, h, cw, nameW, valW, lh) => VStack({ align: "leading", spacing: 0, width: cw },
      valW ? HStack({ width: cw, height: 16, margin: { bottom: 4 } }, second(dateLine, 13), Spacer(), second("nog te gaan", 13)) : null,
      ms.map(l => valW ? row(l, font, h, cw, nameW, valW, lh) : HStack({ spacing: 8, height: h, width: cw, frameAlign: "leading", label: l.name + " nog " + l.long },
        t(l.name, font, l.name === "Nu" ? "semibold" : "regular", { width: nameW, frameAlign: "leading" }), lane(l.c, l.k, cw - nameW - 8, lh))));
    const counter = label => VStack({ align: "leading", spacing: 2 }, second(label), HStack({ spacing: 6, align: "center" }, t(n, 34, "bold", { contentTransition: "numericText", accentable: true }), starIcon(17, RED)));

    if (f === "medium") return HStack({ ...card, spacing: 20, align: "top" },
      VStack({ spacing: 0, width: W - 152 }, ms.map(l => row(l, 13, 24, W - 152, 56, 48, 10))),
      VStack({ align: "leading", spacing: 0, width: 92, maxHeight: "infinity" }, counter("Sterren"), second("week " + weekTotal, 15, { contentTransition: "numericText" }), Spacer({ minLength: 4 }),
        HStack({ spacing: 8, margin: { trailing: -4, bottom: -4 } }, undoBtn(ctx, 32), addBtn(52, 40))));

    // De week: per dag een kolom, een stip als er niets is, een staafje dat groeit met de sterren.
    const week = (h, head = true) => { const vals = Array.from({ length: 7 }, (_, i) => v(monday + i)), top = Math.max(4, ...vals);
      return VStack({ spacing: 8, maxWidth: "infinity" }, head ? HStack({ maxWidth: "infinity" }, second("Deze week", 13), Spacer(), second(sterren(weekTotal), 13)) : null,
        HStack({ spacing: 0, maxWidth: "infinity", label: "Sterren deze week: " + vals.join(", ") }, vals.map((x, i) => [VStack({ spacing: 4 },
        ZStack({ align: "bottom", width: 8, height: h }, Capsule({ fill: x > 0 || monday + i === today ? RED : { color: ink, opacity: 0.25 }, width: 8, height: Math.max(8, x / top * h) })),
        (monday + i === today ? t : second)(sayDay(monday + i, "nl-BE", { weekday: "narrow" }), 13, monday + i === today ? "semibold" : "regular", { fixedSize: true, label: sayDay(monday + i, "nl-BE", { weekday: "long" }) + ", " + (x === 1 ? "1 ster" : x + " sterren") })), i < 6 ? Spacer({ minLength: 0 }) : null]))); };
    const top = HStack({ spacing: 8, align: "top" }, counter("Sterren vandaag"), Spacer(), HStack({ spacing: 8, margin: { top: -4, trailing: -4 } }, undoBtn(ctx, 40), addBtn(96, 40, "Ster")));
    const month = () => { const d = partsOf(today), dim = daysInMonth(d.year, d.month), first = today - d.n + 1, vals = Array.from({ length: dim }, (_, i) => v(first + i));
      const total = vals.reduce((a, b) => a + b, 0), most = Math.max(1, ...vals);
      return VStack({ align: "leading", spacing: 8, maxWidth: "infinity" }, HStack({ maxWidth: "infinity" }, second(sayDay(today, "nl-BE", { month: "long" }), 15), Spacer(), second(sterren(total), 15)),
        Dots({ data: vals.map((x, i) => first + i > today ? 0 : x / most), columns: 16, gap: 0.3, shape: "circle", color: RED, today: d.n - 1, maxWidth: "infinity" })); };

    if (f === "extraWide") return HStack({ ...card, spacing: 32, align: "top" },
      VStack({ align: "leading", spacing: 16, maxWidth: "infinity", maxHeight: "infinity" }, top, gap, rows(15, 36, (W - 72) / 2, 70, 88, 10)),
      VStack({ align: "leading", spacing: 16, maxWidth: "infinity", maxHeight: "infinity" }, week(72), gap, month()));
    if (f === "extraLarge") return VStack({ ...card, spacing: 16 }, top, rows(15, 38, W - 40, 70, 88, 10), week(56), gap, month());
    return VStack({ ...card, spacing: 16 }, top, rows(15, Math.floor((H - 32 - 195) / 5), W - 40, 70, 88, 10), gap, week(28, false));
  },
  extraWide: ctx => widget.render(ctx),
  lockScreen: {
    circular: ctx => { const d = moments(ctx)[1]; return Gauge({ value: d.k, min: 0, max: 1, label: "Dag", valueLabel: d.short.replace(" ", ""), style: "circularCapacity" }); },
    rectangular: ctx => { const ms = moments(ctx); return VStack({ align: "leading", spacing: 0, maxWidth: "infinity", frameAlign: "leading" },
      Text("Vandaag nog " + ms[1].long, { font: 15, weight: "semibold", lineLimit: 1, minScale: 0.6 }), Text("Week nog " + ms[2].long, { font: 15, lineLimit: 1, minScale: 0.6 }),
      Progress({ value: ms[1].k, total: 1 })); },
    inline: ctx => Text("Nog " + moments(ctx)[1].long + " · " + stars(ctx) + " ★", { lineLimit: 1 }),
  },
  control: ctx => ({ title: "Ster erbij", value: stars(ctx) + " vandaag", icon: "star", action: "add" }),
};
