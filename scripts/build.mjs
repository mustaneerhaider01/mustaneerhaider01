// Builds the images in assets/ that the profile README shows, in the portfolio's dark look:
//   banner.svg  headline and role from the portfolio's Sanity content, with an animated agent run
//   stack.svg   every Skill from Sanity, with its logo, grouped like the site's "Tools & skills"
//   stats.svg   contributions, streaks, PRs, stars and top languages from the GitHub API
//   work/*.svg  a card per featured case study: title, summary and its tech logos
//
// Usage: GITHUB_TOKEN=… node scripts/build.mjs [banner] [stack] [stats] [work]   (no names = all)
// No dependencies: Node 20+ only.

import { readFile, writeFile, mkdir } from "node:fs/promises";

const SANITY = "https://nhltvvlv.apicdn.sanity.io/v2024-01-01/data/query/production";
const LOGIN = process.env.GH_LOGIN || "mustaneerhaider01";
const OUT = new URL("../assets/", import.meta.url);
const W = 1280;

// Dark-theme tokens from the portfolio's app/globals.css.
const C = {
  ink: "#0d0d0f",
  ink2: "#151517",
  ink3: "#1d1d20",
  paper: "#f1ede6",
  mist: "#a3a19b",
  ember: "#ffb020",
  emberDeep: "#ff7a1a",
  gold: "#dead55",
  goldDeep: "#4c3d23",
  grid: "rgba(255,214,150,0.07)",
  line: "rgba(255,255,255,0.07)",
};

// The order and wording of the site's skill categories (sanity/lib/options.ts).
const CATEGORIES = [
  ["ai", "Generative AI & LLMs", "Frontier models wired in for quality, safety and cost."],
  ["agents", "Agentic AI", "Agents that plan, call tools and act inside real systems."],
  ["rag", "RAG & Search", "Answers grounded in your own documents, with sources."],
  ["frontend", "Frontend & Mobile", "Fast, polished interfaces on the web, iOS and Android."],
  ["backend", "Full-Stack & APIs", "Servers, APIs and the product logic between them."],
  ["data", "Databases & Deployment", "Data that holds up, shipped through clean pipelines."],
  ["automation", "Automation & Integrations", "Payments, messaging and workflows that run themselves."],
  ["auth", "Authentication", "Sign-in, sessions and access control done properly."],
];

// ---------------------------------------------------------------- helpers

const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const b64 = (buf) => Buffer.from(buf).toString("base64");

const fontFile = async (name) => b64(await readFile(new URL(`./fonts/${name}`, import.meta.url)));
const FONT_CSS = [
  ["Bricolage", 700, await fontFile("bricolage-grotesque-latin-700-normal.woff")],
  ["Geist", 400, await fontFile("geist-sans-latin-400-normal.woff")],
  ["GeistMono", 500, await fontFile("geist-mono-latin-500-normal.woff")],
]
  .map(([f, w, data]) => `@font-face{font-family:${f};font-weight:${w};src:url(data:font/woff;base64,${data}) format("woff")}`)
  .join("");

const BASE_CSS = `${FONT_CSS}
.h{font-family:Bricolage,'Segoe UI',system-ui,sans-serif;font-weight:700}
.t{font-family:Geist,'Segoe UI',system-ui,sans-serif}
.m{font-family:GeistMono,ui-monospace,SFMono-Regular,Menlo,monospace;font-weight:500}`;

/** Greedy word wrap, by an estimate of each character's width in ems. */
function wrap(words, maxWidth, size, em = 0.55) {
  const lines = [[]];
  let width = 0;
  for (const word of words) {
    const w = (word.text.length + 1) * size * em;
    if (width + w > maxWidth && lines.at(-1).length) {
      lines.push([]);
      width = 0;
    }
    lines.at(-1).push(word);
    width += w;
  }
  return lines;
}

const wrapChars = (text, max) => wrap(text.split(" ").map((t) => ({ text: t })), max, 1, 1).map((l) => l.map((w) => w.text).join(" "));

/** The site's Backdrop: ink, gold grid tiles edge to edge, amber glow at the top. */
function backdrop(w, h, { glowX = w / 2, glowY = 0, glowR = 520 } = {}) {
  return `
  <defs>
    <clipPath id="clip"><rect width="${w}" height="${h}" rx="20"/></clipPath>
    <pattern id="grid" width="64" height="64" patternUnits="userSpaceOnUse">
      <path d="M64 0H0V64" fill="none" stroke="${C.grid}" stroke-width="1"/>
    </pattern>
    <radialGradient id="glow">
      <stop offset="0" stop-color="${C.ember}" stop-opacity="0.16"/>
      <stop offset="0.62" stop-color="${C.ember}" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <g clip-path="url(#clip)">
    <rect width="${w}" height="${h}" fill="${C.ink}"/>
    <rect width="${w}" height="${h}" fill="url(#grid)"/>
    <circle class="glow" cx="${glowX}" cy="${glowY}" r="${glowR}" fill="url(#glow)"/>
  </g>
  <rect x="0.5" y="0.5" width="${w - 1}" height="${h - 1}" rx="19.5" fill="none" stroke="${C.line}"/>`;
}

const svg = (w, h, css, body, label) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(label)}">
<style>${BASE_CSS}${css}
@media (prefers-reduced-motion: reduce){*{animation:none!important}}</style>
${body}
</svg>
`;

async function sanity(query) {
  const res = await fetch(`${SANITY}?query=${encodeURIComponent(query)}`);
  if (!res.ok) throw new Error(`Sanity ${res.status}`);
  return (await res.json()).result;
}

// ---------------------------------------------------------------- banner

async function banner() {
  const p = await sanity(`*[_type=="pageInfo"][0]{name, role, headline, location, availableForWork}`);
  const H = 470;
  const firstName = p.name.split(" ")[0];
  const available = p.availableForWork !== false;

  // Headline: words between *…* are the accent, as on the site.
  const words = [];
  for (const [i, part] of p.headline.split("*").entries()) {
    for (const text of part.split(/\s+/).filter(Boolean)) words.push({ text, accent: i % 2 === 1 });
  }
  const size = 56;
  const lines = wrap(words, 660, size, 0.56);
  const headY = 170;
  const headline = lines
    .map(
      (line, i) =>
        `<text class="h" x="64" y="${headY + i * 64}" font-size="${size}" letter-spacing="-1.2">${line
          .map((w) => `<tspan fill="${w.accent ? C.ember : C.paper}">${esc(w.text)}</tspan>`)
          .join(" ")}</text>`,
    )
    .join("\n  ");

  const eyebrow = `${p.role} · ${p.location}`.toUpperCase();
  const pillY = headY + (lines.length - 1) * 64 + 36;

  // An agent run, as the site's hero acts it out: each step appears in turn, then the loop restarts.
  const steps = [
    ["USER", "Refund order #4821, wrong size", "", C.mist],
    ["PLAN", "lookup → refund → notify", "", C.gold],
    ["TOOL", "orders.lookup(4821)", "✓ 118ms", C.ember],
    ["TOOL", "payments.refund(42.00)", "needs approval", C.ember],
    ["HUMAN", "Approved by ops", "✓", C.paper],
    ["TOOL", "email.send(customer)", "✓ 96ms", C.ember],
    ["DONE", "Refund issued · customer told", "3 tools", C.gold],
  ];
  const px = 772;
  const pw = W - px - 56;
  const rowH = 42;
  const ph = 64 + steps.length * rowH;
  const py = (H - ph) / 2;
  const T = 16; // seconds per loop
  const keyframes = steps
    .map((_, i) => {
      const a = 6 + i * 9;
      return `@keyframes s${i}{0%,${a}%{opacity:0;transform:translateY(8px)}${a + 3}%,88%{opacity:1;transform:translateY(0)}95%,100%{opacity:0;transform:translateY(0)}}
.s${i}{animation:s${i} ${T}s ease-out infinite}`;
    })
    .join("\n");
  const rows = steps
    .map(([tag, text, status, color], i) => {
      const y = py + 56 + i * rowH;
      const statusColor = status === "needs approval" ? C.emberDeep : C.mist;
      return `<g class="s${i}">
    <rect x="${px + 20}" y="${y}" width="58" height="24" rx="6" fill="none" stroke="${color}" stroke-opacity="0.45"/>
    <text class="m" x="${px + 49}" y="${y + 16.5}" font-size="11" fill="${color}" text-anchor="middle" letter-spacing="1">${tag}</text>
    <text class="m" x="${px + 92}" y="${y + 17}" font-size="14" fill="${C.paper}">${esc(text)}</text>
    <text class="m" x="${px + pw - 20}" y="${y + 17}" font-size="12" fill="${statusColor}" text-anchor="end">${esc(status)}</text>
  </g>`;
    })
    .join("\n  ");

  const css = `
.glow{animation:breathe 7s ease-in-out infinite;transform-origin:50% 0}
@keyframes breathe{0%,100%{opacity:.75}50%{opacity:1}}
.pulse{animation:pulse 2s ease-out infinite;transform-box:fill-box;transform-origin:center}
@keyframes pulse{0%{transform:scale(1);opacity:.7}100%{transform:scale(3);opacity:0}}
.caret{animation:blink 1.1s steps(1) infinite}
@keyframes blink{50%{opacity:0}}
${keyframes}`;

  const body = `${backdrop(W, H, { glowX: 420, glowY: -40, glowR: 640 })}
  <line x1="64" y1="91" x2="96" y2="91" stroke="${C.ember}" stroke-width="2"/>
  <text class="m" x="110" y="96" font-size="15" fill="${C.ember}" letter-spacing="2.4">${esc(eyebrow)}</text>
  ${headline}
  <g transform="translate(64 ${pillY})">
    <rect width="${available ? 262 : 170}" height="34" rx="17" fill="${C.ink2}" stroke="${C.line}"/>
    <circle class="pulse" cx="20" cy="17" r="4" fill="${available ? C.ember : C.mist}"/>
    <circle cx="20" cy="17" r="4" fill="${available ? C.ember : C.mist}"/>
    <text class="t" x="34" y="22" font-size="14.5" fill="${C.paper}">${available ? "Available for new projects" : "Booked for now"}</text>
  </g>
  <text class="h" x="64" y="${H - 46}" font-size="30" fill="${C.paper}" letter-spacing="-0.6">${esc(firstName)}<tspan fill="${C.ember}">.</tspan></text>
  <text class="m" x="${64 + firstName.length * 17.5 + 26}" y="${H - 50}" font-size="15" fill="${C.mist}">mustaneerhaider.vercel.app</text>

  <rect x="${px}" y="${py}" width="${pw}" height="${ph}" rx="16" fill="${C.ink2}" fill-opacity="0.92" stroke="${C.line}"/>
  <circle cx="${px + 24}" cy="${py + 26}" r="5" fill="${C.ink3}"/><circle cx="${px + 42}" cy="${py + 26}" r="5" fill="${C.ink3}"/><circle cx="${px + 60}" cy="${py + 26}" r="5" fill="${C.ink3}"/>
  <text class="m" x="${px + 80}" y="${py + 31}" font-size="13" fill="${C.mist}">agent.run()</text>
  <circle cx="${px + pw - 62}" cy="${py + 26}" r="3.5" fill="${C.ember}" class="caret"/>
  <text class="m" x="${px + pw - 20}" y="${py + 31}" font-size="12" fill="${C.ember}" text-anchor="end">LIVE</text>
  <line x1="${px}" y1="${py + 46}" x2="${px + pw}" y2="${py + 46}" stroke="${C.line}"/>
  ${rows}`;

  return svg(W, H, css, body, `${p.name}: ${p.headline.replaceAll("*", "")}`);
}

// ---------------------------------------------------------------- stack

async function stack() {
  const skills = await sanity(
    `*[_type=="skill"] | order(progress desc, title asc){title, category, kind, "logo": image.asset->url}`,
  );
  const logos = await Promise.all(
    skills.map(async (s) => {
      if (!s.logo) return null;
      const text = await (await fetch(s.logo)).text();
      // currentColor has nothing to inherit inside <image>, so give it the colour the site would.
      const fixed = text.replaceAll("currentColor", s.kind === "technique" ? C.ember : C.paper);
      return `data:image/svg+xml;base64,${b64(fixed)}`;
    }),
  );
  skills.forEach((s, i) => (s.data = logos[i]));

  const pad = 24;
  const gap = 20;
  const colW = (W - pad * 2 - gap) / 2;
  const inner = 22;
  const perRow = 3;
  const tileGap = 10;
  const tileW = (colW - inner * 2 - tileGap * (perRow - 1)) / perRow;
  const tileH = 54;
  const headH = 92;

  const groups = CATEGORIES.map(([key, title, blurb]) => {
    const items = skills.filter((s) => s.category === key);
    items.sort((a, b) => (a.kind === b.kind ? 0 : a.kind === "tool" ? -1 : 1));
    const rows = Math.ceil(items.length / perRow);
    return { title, blurb, items, h: headH + rows * tileH + (rows - 1) * tileGap + inner };
  }).filter((g) => g.items.length);

  // Masonry: each group goes into the shorter column, in the site's order.
  const cols = [pad, pad];
  const cards = [];
  for (const g of groups) {
    const c = cols[0] <= cols[1] ? 0 : 1;
    const x = pad + c * (colW + gap);
    const y = cols[c];
    cols[c] += g.h + gap;
    const tiles = g.items
      .map((s, i) => {
        const tx = x + inner + (i % perRow) * (tileW + tileGap);
        const ty = y + headH + Math.floor(i / perRow) * (tileH + tileGap);
        const technique = s.kind === "technique";
        const lines = wrapChars(s.title, 16);
        const fs = lines.length > 1 ? 13 : 14;
        const text = lines
          .map((l, j) => `<tspan x="${tx + 50}" y="${ty + tileH / 2 + (lines.length > 1 ? (j ? 14 : -2) : 5)}">${esc(l)}</tspan>`)
          .join("");
        return `<g>
      <rect x="${tx}" y="${ty}" width="${tileW}" height="${tileH}" rx="11" fill="${technique ? "rgba(222,173,85,0.06)" : C.ink3}" stroke="${technique ? C.goldDeep : C.line}"/>
      ${s.data ? `<image href="${s.data}" x="${tx + 14}" y="${ty + (tileH - 26) / 2}" width="26" height="26"/>` : ""}
      <text class="t" font-size="${fs}" fill="${technique ? C.gold : C.paper}">${text}</text>
    </g>`;
      })
      .join("\n    ");
    cards.push(`<g>
    <rect x="${x}" y="${y}" width="${colW}" height="${g.h}" rx="16" fill="${C.ink2}" fill-opacity="0.9" stroke="${C.line}"/>
    <line x1="${x + inner}" y1="${y + 30}" x2="${x + inner + 18}" y2="${y + 30}" stroke="${C.ember}" stroke-width="2"/>
    <text class="h" x="${x + inner + 28}" y="${y + 38}" font-size="23" fill="${C.paper}" letter-spacing="-0.3">${esc(g.title)}</text>
    <text class="m" x="${x + colW - inner}" y="${y + 36}" font-size="13" fill="${C.ember}" text-anchor="end">${String(g.items.length).padStart(2, "0")}</text>
    <text class="t" x="${x + inner}" y="${y + 66}" font-size="14.5" fill="${C.mist}">${esc(g.blurb)}</text>
    ${tiles}
  </g>`);
  }

  const H = Math.max(...cols) - gap + pad;
  // No entrance animation: browsers pause animations in off-screen images, which would leave tiles hidden.
  const css = "";
  return svg(W, H, css, `${backdrop(W, H, { glowY: -80, glowR: 700 })}\n  ${cards.join("\n  ")}`, `Tech stack: ${skills.map((s) => s.title).join(", ")}`);
}

// ---------------------------------------------------------------- stats

async function github(query, variables = {}) {
  const token = process.env.GITHUB_TOKEN;
  if (!token) throw new Error("GITHUB_TOKEN is required for the stats image");
  const res = await fetch("https://api.github.com/graphql", {
    method: "POST",
    headers: { Authorization: `bearer ${token}`, "Content-Type": "application/json", "User-Agent": "profile-readme-build" },
    body: JSON.stringify({ query, variables }),
  });
  const json = await res.json();
  if (!res.ok || json.errors) throw new Error(`GitHub: ${JSON.stringify(json.errors ?? json)}`);
  return json.data;
}

async function stats() {
  const { user } = await github(
    `query($login: String!) {
      user(login: $login) {
        createdAt
        pullRequests { totalCount }
        repositories(ownerAffiliations: OWNER, isFork: false, privacy: PUBLIC, first: 100) {
          totalCount
          nodes { stargazerCount languages(first: 10, orderBy: { field: SIZE, direction: DESC }) { edges { size node { name color } } } }
        }
      }
    }`,
    { login: LOGIN },
  );

  // One contributionsCollection per year since the account was created.
  const now = new Date();
  const first = new Date(user.createdAt).getUTCFullYear();
  const years = [];
  for (let y = first; y <= now.getUTCFullYear(); y++) years.push(y);
  const yearly = await github(
    `query($login: String!) { user(login: $login) { ${years
      .map((y) => {
        const to = y === now.getUTCFullYear() ? now.toISOString() : `${y}-12-31T23:59:59Z`;
        return `y${y}: contributionsCollection(from: "${y}-01-01T00:00:00Z", to: "${to}") {
          contributionCalendar { totalContributions weeks { contributionDays { date contributionCount } } } }`;
      })
      .join("\n")} } }`,
    { login: LOGIN },
  );
  const calendars = years.map((y) => yearly.user[`y${y}`].contributionCalendar);
  const total = calendars.reduce((sum, c) => sum + c.totalContributions, 0);
  const thisYear = calendars.at(-1).totalContributions;
  const days = calendars
    .flatMap((c) => c.weeks.flatMap((w) => w.contributionDays))
    .sort((a, b) => a.date.localeCompare(b.date));

  let longest = 0;
  let run = 0;
  for (const d of days) {
    run = d.contributionCount > 0 ? run + 1 : 0;
    longest = Math.max(longest, run);
  }
  // The current streak survives a quiet today: count back from yesterday if today is empty.
  let current = 0;
  let i = days.length - 1;
  if (i >= 0 && days[i].contributionCount === 0) i--;
  for (; i >= 0 && days[i].contributionCount > 0; i--) current++;

  const repos = user.repositories.nodes;
  const stars = repos.reduce((sum, r) => sum + r.stargazerCount, 0);
  const langs = new Map();
  for (const r of repos)
    for (const e of r.languages.edges) {
      const l = langs.get(e.node.name) ?? { size: 0, color: e.node.color ?? C.mist };
      l.size += e.size;
      langs.set(e.node.name, l);
    }
  const langTotal = [...langs.values()].reduce((s, l) => s + l.size, 0) || 1;
  const top = [...langs.entries()].sort((a, b) => b[1].size - a[1].size).slice(0, 8);

  const fmt = (n) => n.toLocaleString("en-US");
  const cells = [
    [fmt(total), `Contributions since ${first}`],
    [fmt(thisYear), `Contributions in ${now.getUTCFullYear()}`],
    [`${current}`, `Current streak, days`, true],
    [`${longest}`, "Longest streak, days"],
    [fmt(user.pullRequests.totalCount), "Pull requests"],
    [fmt(user.repositories.totalCount), `Public repos · ${fmt(stars)} ★`],
  ];

  const H = 360;
  const cellW = 222;
  const cellH = 112;
  const gx = 40;
  const gy = 110;
  const cellsSvg = cells
    .map(([value, label, hot], k) => {
      const x = gx + (k % 3) * (cellW + 12);
      const y = gy + Math.floor(k / 3) * (cellH + 12);
      return `<g>
    <rect x="${x}" y="${y}" width="${cellW}" height="${cellH}" rx="14" fill="${C.ink2}" fill-opacity="0.9" stroke="${hot ? C.goldDeep : C.line}"/>
    <text class="h" x="${x + 20}" y="${y + 56}" font-size="40" fill="${hot ? C.ember : C.paper}" letter-spacing="-1">${esc(value)}</text>
    <text class="t" x="${x + 20}" y="${y + 88}" font-size="14.5" fill="${C.mist}">${esc(label)}</text>
  </g>`;
    })
    .join("\n  ");

  const lx = 790;
  const lw = W - lx - 40;
  let off = 0;
  const bar = top
    .map(([, l]) => {
      const w = (l.size / langTotal) * lw;
      const r = `<rect x="${lx + off}" y="122" width="${Math.max(w - 2, 1)}" height="10" fill="${l.color}"/>`;
      off += w;
      return r;
    })
    .join("");
  const legend = top
    .map(([name, l], k) => {
      const x = lx + (k % 2) * (lw / 2);
      const y = 176 + Math.floor(k / 2) * 40;
      return `<g>
    <circle cx="${x + 6}" cy="${y - 5}" r="6" fill="${l.color}"/>
    <text class="t" x="${x + 22}" y="${y}" font-size="15" fill="${C.paper}">${esc(name)}</text>
    <text class="m" x="${x + lw / 2 - 24}" y="${y}" font-size="13" fill="${C.mist}" text-anchor="end">${((l.size / langTotal) * 100).toFixed(1)}%</text>
  </g>`;
    })
    .join("\n  ");

  const updated = now.toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
  const css = "";
  const body = `${backdrop(W, H, { glowX: 360, glowY: -60, glowR: 560 })}
  <line x1="40" y1="56" x2="58" y2="56" stroke="${C.ember}" stroke-width="2"/>
  <text class="h" x="68" y="64" font-size="26" fill="${C.paper}" letter-spacing="-0.4">GitHub activity</text>
  <text class="m" x="40" y="90" font-size="13" fill="${C.mist}">@${esc(LOGIN)} · updated ${esc(updated)}</text>
  ${cellsSvg}
  <line x1="${lx - 28}" y1="40" x2="${lx - 28}" y2="${H - 40}" stroke="${C.line}"/>
  <text class="h" x="${lx}" y="64" font-size="26" fill="${C.paper}" letter-spacing="-0.4">Top languages</text>
  <text class="m" x="${lx}" y="90" font-size="13" fill="${C.mist}">by code size across public repos</text>
  <clipPath id="barclip"><rect x="${lx}" y="122" width="${lw}" height="10" rx="5"/></clipPath>
  <g clip-path="url(#barclip)" ><rect x="${lx}" y="122" width="${lw}" height="10" fill="${C.ink3}"/>${bar}</g>
  ${legend}`;
  return svg(W, H, css, body, `GitHub activity for ${LOGIN}: ${total} contributions, current streak ${current} days`);
}

// ---------------------------------------------------------------- featured work

// One card per featured case study (assets/work/<slug>.svg), each linked from the README.
const FEATURED = ["techemulsion-crm", "expedientvms", "lingo", "uber-eats-clone"];

async function logoData(url, kind) {
  const text = await (await fetch(url)).text();
  // currentColor has nothing to inherit inside <image>, so give it the colour the site would.
  return `data:image/svg+xml;base64,${b64(text.replaceAll("currentColor", kind === "technique" ? C.ember : C.paper))}`;
}

async function work() {
  const projects = await sanity(
    `*[_type=="project" && slug.current in $slugs]{title, "slug": slug.current, summary,
      "tech": technologies[]->{title, kind, "logo": image.asset->url}}`.replace("$slugs", JSON.stringify(FEATURED)),
  );
  await mkdir(new URL("work/", OUT), { recursive: true });
  for (const p of projects) {
    const w = 640;
    const h = 300;
    const summary = wrapChars((p.summary ?? "").replace(/\s+/g, " "), 66);
    const lines = summary.slice(0, 3);
    if (summary.length > 3) lines[2] = lines[2].replace(/[\s,.;:]*\S*$/, "…");
    const tech = (p.tech ?? []).filter((t) => t?.logo && t.kind !== "technique").slice(0, 7);
    const logos = await Promise.all(tech.map((t) => logoData(t.logo, t.kind)));
    const titleSize = p.title.length > 22 ? 30 : 36;
    const body = `${backdrop(w, h, { glowX: 160, glowY: -40, glowR: 360 })}
  <line x1="32" y1="45" x2="56" y2="45" stroke="${C.ember}" stroke-width="2"/>
  <text class="m" x="68" y="50" font-size="13" fill="${C.mist}" letter-spacing="3">CASE STUDY</text>
  <text class="h" x="32" y="104" font-size="${titleSize}" fill="${C.paper}" letter-spacing="-0.6">${esc(p.title)}</text>
  ${lines.map((l, i) => `<text class="t" x="32" y="${142 + i * 24}" font-size="15.5" fill="${C.mist}">${esc(l)}</text>`).join("\n  ")}
  ${logos.map((d, i) => `<g><rect x="${32 + i * 46}" y="${h - 70}" width="38" height="38" rx="10" fill="${C.ink3}" stroke="${C.line}"/><image href="${d}" x="${41 + i * 46}" y="${h - 61}" width="20" height="20"><title>${esc(tech[i].title)}</title></image></g>`).join("")}
  <text class="m" x="${w - 32}" y="${h - 45}" font-size="14" fill="${C.ember}" text-anchor="end">Read case study →</text>`;
    await writeFile(new URL(`work/${p.slug}.svg`, OUT), svg(w, h, "", body, `${p.title}: ${p.summary ?? ""}`));
    console.log(`assets/work/${p.slug}.svg`);
  }
}

// ---------------------------------------------------------------- main

const builders = { banner, stack, stats, work };
const wanted = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(builders);
await mkdir(OUT, { recursive: true });
for (const name of wanted) {
  if (!builders[name]) throw new Error(`Unknown image: ${name}`);
  const out = await builders[name]();
  if (out === undefined) continue; // wrote its own files
  await writeFile(new URL(`${name}.svg`, OUT), out);
  console.log(`assets/${name}.svg  ${(out.length / 1024).toFixed(0)} KB`);
}
