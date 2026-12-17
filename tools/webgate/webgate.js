#!/usr/bin/env node
/**
 * webgate — reusable CI gate for static websites.
 * Audits + checks + accessibility (axe-core) + a pass/fail release gate.
 *
 * Usage:
 *   node webgate.js [--dir .] [--config webgate.config.json] [--out webgate-report] [--json]
 *
 * Exits 0 when the gate passes, 1 when a blocking check fails (for CI).
 */
const http = require("http");
const path = require("path");
const fs = require("fs");
const { chromium } = require("playwright");

const MIME = {
  ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png",
  ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".gif": "image/gif",
  ".webp": "image/webp", ".avif": "image/avif", ".ico": "image/x-icon",
  ".woff": "font/woff", ".woff2": "font/woff2", ".ttf": "font/ttf",
  ".txt": "text/plain; charset=utf-8", ".xml": "application/xml",
  ".pdf": "application/pdf", ".map": "application/json",
};

const argv = process.argv.slice(2);
function arg(name, def) {
  const i = argv.indexOf(name);
  return i !== -1 && argv[i + 1] ? argv[i + 1] : def;
}
const flag = (name) => argv.includes(name);

const ROOT = path.resolve(arg("--dir", process.cwd()));
const CONFIG_PATH = path.resolve(arg("--config", path.join(__dirname, "webgate.config.json")));
const OUT_DIR = path.resolve(arg("--out", "webgate-report"));
const WANT_JSON = flag("--json");

const DEFAULT_CONFIG = {
  siteDir: ".",
  pages: [],
  testMobile: true,
  excludePages: [],
  failOn: {
    brokenAssets: true, brokenImages: true, missingAlt: true, missingDimensions: false,
    horizontalOverflow: true, missingTitle: true, missingMetaDescription: false,
    multipleH1: true, axeSeriousOrCritical: true,
  },
  axeTags: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"],
};

const config = loadConfig();
const FAIL = config.failOn;

function loadConfig() {
  let cfg = JSON.parse(JSON.stringify(DEFAULT_CONFIG));
  // site dir override (top-level) 
  try {
    const file = JSON.parse(fs.readFileSync(CONFIG_PATH, "utf8"));
    cfg = mergeDeep(cfg, file);
  } catch (e) { /* no config */ }
  cfg.siteDir = arg("--dir", null) ? ROOT : path.resolve(process.cwd(), cfg.siteDir === "." ? "." : cfg.siteDir);
  return cfg;
}
function mergeDeep(a, b) {
  for (const k in b) {
    if (b[k] && typeof b[k] === "object" && !Array.isArray(b[k])) a[k] = mergeDeep(a[k] || {}, b[k]);
    else a[k] = b[k];
  }
  return a;
}

// ---------- static server ----------
function startServer(root) {
  const server = http.createServer((req, res) => {
    let p = decodeURIComponent(req.url.split("?")[0]);
    if (p.startsWith("/api/")) {
      const up = http.request({ host: "127.0.0.1", port: 4379, path: req.url, method: req.method }, (upRes) => {
        res.writeHead(upRes.statusCode, upRes.headers);
        upRes.pipe(res);
      });
      req.pipe(up);
      return;
    }
    if (p === "/") p = "/index.html";
    const filePath = path.join(root, path.normalize(p).replace(/^(\.\.[\/\\])+/, ""));
    if (!filePath.startsWith(root)) { res.writeHead(403); res.end("forbidden"); return; }
    fs.readFile(filePath, (err, data) => {
      if (err) { res.writeHead(404, { "Content-Type": "text/plain" }); res.end("Not found"); return; }
      res.writeHead(200, { "Content-Type": MIME[path.extname(filePath).toLowerCase()] || "application/octet-stream" });
      res.end(data);
    });
  });
  return new Promise((resolve) => server.listen(0, "127.0.0.1", () => resolve({ server, port: server.address().port })));
}

// ---------- discovery ----------
function discoverPages(root, cfg) {
  const pages = [];
  (function walk(dir) {
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      if (ent.name.startsWith(".") || ent.name === "node_modules") continue;
      const full = path.join(dir, ent.name);
      if (ent.isDirectory()) walk(full);
      else if (/\.html?$/i.test(ent.name)) pages.push("/" + path.relative(root, full).split(path.sep).join("/"));
    }
  })(root);
  let list = cfg.pages && cfg.pages.length ? cfg.pages : pages;
  const ex = cfg.excludePages || [];
  if (ex.length) list = list.filter((p) => !ex.some((e) => p === e || p.endsWith(e)));
  return [...new Set(list)].sort();
}

function sitemapLocs(root) {
  const sm = [path.join(root, "sitemap.xml"), path.join(root, "sitemap-0.xml")].find((file) => fs.existsSync(file));
  if (!sm) return null;
  const xml = fs.readFileSync(sm, "utf8");
  return [...xml.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)].map((m) => m[1]);
}

// ---------- per-page check ----------
async function checkPage(browser, baseUrl, pagePath, viewport, cfg) {
  const context = await browser.newContext({ viewport });
  const page = await context.newPage();
  const brokenAssets = new Set();
  page.on("response", (res) => {
    try {
      const u = new URL(res.url());
      if (u.origin === baseUrl && res.status() >= 400) brokenAssets.add(`${res.status()} ${u.pathname}`);
    } catch (e) {}
  });
  page.on("requestfailed", (req) => {
    try { const u = new URL(req.url()); if (u.origin === baseUrl) brokenAssets.add(`ERR ${u.pathname}`); } catch (e) {}
  });

  await page.goto(baseUrl + pagePath, { waitUntil: "domcontentloaded", timeout: 30000 }).catch(() => {});
  await page.waitForTimeout(1200);
  // scroll to trigger lazy-loading
  await page.evaluate(async () => {
    await new Promise((res) => {
      let y = 0; const step = 400;
      const t = setInterval(() => { y += step; window.scrollTo(0, y); if (y >= document.body.scrollHeight) { clearInterval(t); res(); } }, 100);
    });
  });
  await page.waitForTimeout(1200);

  const dom = await page.evaluate(() => {
    const imgs = [...document.images];
    return {
      title: document.title || "",
      lang: document.documentElement.lang || "",
      metaDescription: (document.querySelector('meta[name="description"]') || {}).content || "",
      h1: document.querySelectorAll("h1").length,
      images: imgs.map((i) => ({
        src: (i.currentSrc || i.src || "").split("/").pop(),
        alt: i.hasAttribute("alt") ? i.getAttribute("alt") : null,
        w: i.naturalWidth, h: i.naturalHeight,
        hasDim: i.hasAttribute("width") && i.hasAttribute("height"),
        complete: i.complete,
      })),
      overflow: document.documentElement.scrollWidth - document.documentElement.clientWidth,
    };
  });

  // axe-core
  let axe = null;
  try {
    await page.addScriptTag({ path: require.resolve("axe-core/axe.min.js") });
    const res = await page.evaluate(async (tags) => {
      return await axe.run(document, { runOnly: { type: "tag", values: tags } });
    }, cfg.axeTags);
    axe = res.violations.map((v) => ({ id: v.id, impact: v.impact, help: v.help, nodes: v.nodes.length }));
  } catch (e) {
    axe = [{ id: "axe-error", impact: "critical", help: String(e.message).slice(0, 200), nodes: 0 }];
  }
  await context.close();

  const brokenImages = dom.images.filter((i) => i.complete && i.w === 0).map((i) => i.src);
  const missingAlt = dom.images.filter((i) => i.alt === null).map((i) => i.src);
  const noDim = dom.images.filter((i) => !i.hasDim).map((i) => i.src);

  return {
    page: pagePath, viewport: viewport.width + "x" + viewport.height,
    title: dom.title, lang: dom.lang, hasMetaDescription: !!dom.metaDescription,
    h1: dom.h1, overflow: dom.overflow,
    imageCount: dom.images.length,
    brokenImages, missingAlt, noDim,
    brokenAssets: [...brokenAssets],
    axe: axe || [],
  };
}

// ---------- report ----------
function suggestionFor(id, ctx) {
  switch (id) {
    case "broken-image": return "Fix the image path or replace the file; verify the URL returns 200.";
    case "missing-alt": return "Add descriptive alt text (use alt=\"\" only for purely decorative images).";
    case "missing-dimensions": return "Add width/height (or aspect-ratio) to prevent layout shift.";
    case "horizontal-overflow": return "Find the wide element (image, pre, table, long word) and constrain it (max-width:100%, overflow-wrap, grid/fix).";
    case "missing-title": return "Add a unique, descriptive <title>.";
    case "missing-meta-description": return "Add <meta name=\"description\"> (~120–160 chars).";
    case "multiple-h1": return "Use one <h1> per page; use <h2>–<h6> for sections.";
    case "broken-asset": return "Fix the broken asset path/URL (or re-upload the file).";
    case "sitemap-coverage": return "Add the page to sitemap.xml so search engines can crawl it.";
    default: return "Review the flagged rule and correct at the source.";
  }
}

function axeSuggestion(v) {
  const map = {
    "image-alt": "Add alt text to every <img> (decorative: alt=\"\").",
    "html-has-lang": "Add a lang attribute to <html>.",
    "document-title": "Add a descriptive <title>.",
    "meta-description": "Add a meta description.",
    "heading-order": "Fix heading hierarchy (don't skip levels).",
    "link-name": "Add accessible text to links (no 'click here').",
    "button-name": "Add accessible names to buttons.",
    "color-contrast": "Fix text/background contrast (WCAG AA 4.5:1).",
    "label": "Associate form labels with inputs.",
    "landmark-one-main": "Add a main landmark.",
    "skip-link": "Add a skip-to-content link.",
  };
  return map[v.id] || `Resolve ${v.id} (${v.impact}) per WCAG.`;
}

function buildReport(results, cfg, sitemap) {
  const lines = [];
  const fail = cfg.failOn;
  const blocking = [];
  const warnings = [];

  lines.push("# Web Gate Report", "");
  lines.push(`- Site: \`${config.siteDir}\``);
  lines.push(`- Pages checked: ${results.length}`);
  lines.push(`- Generated: ${new Date().toISOString()}`);
  lines.push("");

  const totals = { brokenAssets: 0, brokenImages: 0, missingAlt: 0, noDim: 0, overflow: 0, axeSerious: 0, axeCritical: 0 };
  for (const r of results) {
    const axeSC = (r.axe || []).filter((v) => v.impact === "serious" || v.impact === "critical");
    totals.brokenAssets += r.brokenAssets.length;
    totals.brokenImages += r.brokenImages.length;
    totals.missingAlt += r.missingAlt.length;
    totals.noDim += r.noDim.length;
    totals.overflow += r.overflow > 0 ? 1 : 0;
    totals.axeSerious += axeSC.filter((v) => v.impact === "serious").length;
    totals.axeCritical += axeSC.filter((v) => v.impact === "critical").length;

    const pageBlocking = [];
    if (fail.brokenAssets && r.brokenAssets.length) pageBlocking.push(...r.brokenAssets.map((x) => `broken asset: ${x}`));
    if (fail.brokenImages && r.brokenImages.length) pageBlocking.push(...r.brokenImages.map((x) => `broken image: ${x}`));
    if (fail.missingAlt && r.missingAlt.length) pageBlocking.push(...r.missingAlt.map((x) => `missing alt: ${x}`));
    if (fail.horizontalOverflow && r.overflow > 0) pageBlocking.push(`horizontal overflow: ${r.overflow}px`);
    if (fail.missingTitle && !r.title) pageBlocking.push("missing <title>");
    if (fail.multipleH1 && r.h1 !== 1) pageBlocking.push(`h1 count = ${r.h1}`);
    if (fail.axeSeriousOrCritical && axeSC.length) pageBlocking.push(...axeSC.map((v) => `axe ${v.impact}: ${v.id} (${v.nodes} node(s))`));

    const pageWarn = [];
    if (cfg.failOn.missingDimensions && r.noDim.length) pageWarn.push(...r.noDim.map((x) => `no width/height: ${x}`));
    else if (r.noDim.length) pageWarn.push(...r.noDim.slice(0, 5).map((x) => `no width/height: ${x}`));
    if (!fail.missingMetaDescription && !r.hasMetaDescription) pageWarn.push("missing meta description");
    if (r.brokenAssets.length && !fail.brokenAssets) pageWarn.push(...r.brokenAssets);

    if (pageBlocking.length) blocking.push({ page: r.page, viewport: r.viewport, issues: pageBlocking });
    if (pageWarn.length) warnings.push({ page: r.page, viewport: r.viewport, issues: pageWarn });

    lines.push(`## ${r.page} — ${r.viewport}`, "");
    lines.push(`title: ${r.title || "(none)"} | lang: ${r.lang || "(none)"} | h1: ${r.h1} | images: ${r.imageCount} | overflow: ${r.overflow}px`, "");
    if (r.brokenAssets.length) lines.push(`- **Broken assets:** ${r.brokenAssets.join("; ")}`);
    if (r.brokenImages.length) lines.push(`- **Broken images:** ${r.brokenImages.join("; ")}`);
    if (r.missingAlt.length) lines.push(`- **Missing alt:** ${r.missingAlt.join("; ")}`);
    if (r.noDim.length) lines.push(`- **No width/height:** ${r.noDim.join("; ")}`);
    if (r.axe && r.axe.length) {
      lines.push(`- **axe violations:** ${r.axe.map((v) => `${v.id} [${v.impact}] ×${v.nodes}`).join("; ")}`);
      for (const v of r.axe) lines.push(`  - ${v.id} (${v.impact}, ${v.nodes} node(s)): ${suggestionFor(v.id)}`);
    }
    if (!r.brokenAssets.length && !r.brokenImages.length && !r.missingAlt.length && !r.axe?.length && !r.overflow)
      lines.push("- ✅ no blocking issues detected");
    lines.push("");
  }

  // sitemap coverage
  if (sitemap) {
    const norm = (p) => { let x = p.replace(/\/index\.html$/, "/") || "/"; x = x.replace(/\/$/, ""); return x === "" ? "/" : x; };
    const locs = new Set(sitemap.map((u) => norm(u.replace(/^https?:\/\/[^/]+/, ""))));
    const missing = [...new Set(results.map((r) => r.page))].filter((p) => !locs.has(norm(p)));
    if (missing.length) {
      lines.push(`## Sitemap coverage`, "");
      lines.push(`Pages not listed in sitemap.xml: ${missing.join(", ")}`);
      lines.push("");
      warnings.push({ page: "sitemap", viewport: "-", issues: missing.map((p) => `page not in sitemap: ${p}`) });
    }
  } else {
    lines.push("## Sitemap coverage", "", "- ⚠️ no sitemap.xml found", "");
    warnings.push({ page: "sitemap", viewport: "-", issues: ["no sitemap.xml"] });
  }

  lines.push("## Summary", "");
  lines.push(`- Broken assets: ${totals.brokenAssets}`);
  lines.push(`- Broken images: ${totals.brokenImages}`);
  lines.push(`- Images missing alt: ${totals.missingAlt}`);
  lines.push(`- Images missing width/height: ${totals.noDim}`);
  lines.push(`- Pages with horizontal overflow: ${totals.overflow}`);
  lines.push(`- axe serious/critical nodes: ${totals.axeSerious + totals.axeCritical}`);
  lines.push("");
  lines.push(blocking.length ? `**GATE: FAIL** — ${blocking.length} blocking issue group(s)` : "**GATE: PASS** — no blocking issues");
  if (warnings.length) lines.push("");
  lines.push(`**Warnings:** ${warnings.length}`);

  const pass = blocking.length === 0;
  return { markdown: lines.join("\n"), pass, totals, blocking, warnings };
}

// ---------- main ----------
(async () => {
  const { server, port } = await startServer(config.siteDir);
  const baseUrl = `http://127.0.0.1:${port}`;
  const browser = await chromium.launch();
  const pages = discoverPages(config.siteDir, config);
  const sitemap = sitemapLocs(config.siteDir);
  const viewports = [{ width: 1512, height: 900 }, ...(config.testMobile ? [{ width: 390, height: 844 }] : [])];

  const results = [];
  for (const vp of viewports) {
    for (const p of pages) {
      try {
        results.push(await checkPage(browser, baseUrl, p, vp, config));
      } catch (e) {
        results.push({ page: p, viewport: `${vp.width}x${vp.height}`, title: "", lang: "", hasMetaDescription: false, h1: 0, overflow: 0, imageCount: 0, brokenImages: [], missingAlt: [], noDim: [], brokenAssets: ["EXCEPTION " + e.message.slice(0, 120)], axe: [] });
      }
    }
  }
  await browser.close();
  server.close();

  const { markdown, pass, totals, blocking, warnings } = buildReport(results, config, sitemap);
  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.writeFileSync(path.join(OUT_DIR, "report.md"), markdown + "\n");
  if (WANT_JSON) fs.writeFileSync(path.join(OUT_DIR, "report.json"), JSON.stringify({ results, totals, pass, blocking, warnings }, null, 2));

  process.stdout.write(markdown + "\n");
  console.log(`\nReport written to ${path.join(OUT_DIR, "report.md")}`);
  process.exit(pass ? 0 : 1);
})().catch((e) => { console.error("webgate error:", e.message); process.exit(2); });
