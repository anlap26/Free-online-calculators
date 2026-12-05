import fs from "fs";
import path from "path";
import vm from "vm";
import { fileURLToPath } from "url";
import { tools as sourceTools } from "../content/tools.mjs";
import { articles as coreArticles } from "../content/articles.mjs";
import { semrushArticles } from "../content/articles-semrush.mjs";
import { moreSemrushArticles } from "../content/articles-semrush-rest.mjs";
import { pageCopy } from "../content/pages.mjs";
import { amazonBlocks } from "../content/amazon.mjs";

const SEMRUSH_TOOLS = {
  "seo-text-analyzer": "low-competition-keywords-semrush",
  "meta-tag-generator": "semrush-vs-ahrefs",
  "robots-sitemap-generator": "semrush-free-trial",
  "page-speed-revenue-calculator": "semrush-for-seo",
  "utm-qr-generator": "semrush-free-trial",
  "roas-calculator": "semrush-vs-ahrefs"
};

const semrushCta = {
  en: {
    ctaTitle: "Open Semrush for the part this form cannot see",
    ctaBody: "Semrush is the suite the SEO guides on this site are written around: what to do in a trial, how it compares with Ahrefs and with free tools, and how to look for lower-competition phrases on a new site. This calculator does not log in, and the result does not change if you skip the link. Plans and prices change. Read the current offer.",
    ctaButton: "Open Semrush"
  },
  ru: {
    ctaTitle: "Откройте Semrush для того, чего форма не видит",
    ctaBody: "Semrush — сервис, вокруг которого написаны SEO-статьи этого сайта: что делать в пробном доступе, как он соотносится с Ahrefs и с бесплатными инструментами, и как искать менее конкурентные запросы для нового сайта. Калькулятор в Semrush не входит, и результат не меняется, если ссылку пропустить. Тарифы меняются. Смотрите актуальное предложение.",
    ctaButton: "Открыть Semrush"
  }
};

const semrushExtra = {
  en: `<h2>Where Semrush fits</h2><p>The numbers on this page stay in the browser. For the wider job, read the <a href="{{href:blog/semrush-free-trial}}">Semrush trial guide</a>, <a href="{{href:blog/semrush-vs-ahrefs}}">Semrush versus Ahrefs and free SEO tools</a>, and <a href="{{href:blog/low-competition-keywords-semrush}}">how to find lower-competition phrases</a>. The longer review is <a href="{{href:blog/semrush-for-seo}}">how to use Semrush for SEO</a>. <a href="{{aff:semrush}}">Semrush</a> is optional.</p>`,
  ru: `<h2>Где здесь Semrush</h2><p>Цифры на этой странице остаются в браузере. Дальше по задаче читайте <a href="{{href:blog/semrush-free-trial}}">гайд по пробному доступу Semrush</a>, <a href="{{href:blog/semrush-vs-ahrefs}}">сравнение Semrush, Ahrefs и бесплатных инструментов</a> и <a href="{{href:blog/low-competition-keywords-semrush}}">как искать менее конкурентные запросы</a>. Общий разбор — <a href="{{href:blog/semrush-for-seo}}">как пользоваться Semrush для SEO</a>. <a href="{{aff:semrush}}">Semrush</a> не обязателен.</p>`
};

function emphasizeSemrush(tool) {
  const guide = SEMRUSH_TOOLS[tool.slug];
  if (!guide) return tool;
  const next = { ...tool, affiliate: "semrush", guide };
  if (tool.slug === "page-speed-revenue-calculator") next.secondary = "kinsta";
  for (const lang of ["en", "ru"]) {
    const body = tool[lang].body.includes("semrush-free-trial") ? tool[lang].body : tool[lang].body + semrushExtra[lang];
    next[lang] = { ...tool[lang], ...semrushCta[lang], body };
    if (tool.slug === "page-speed-revenue-calculator") {
      next[lang].secondaryButton = lang === "ru" ? "Смотреть Kinsta" : "See Kinsta";
    }
  }
  return next;
}

const tools = sourceTools.map(emphasizeSemrush);
const articles = [...coreArticles, ...semrushArticles, ...moreSemrushArticles];
import { renderForm } from "./forms.mjs";
import { embedBox, embedHeadLinks, isEmbeddable, renderEmbedPage, renderEmbedLanding } from "./embed.mjs";
import { BASE, SITE, clusters, t, pathFor, abs, page, crumb, breadcrumbLd, faqLd, esc, words, beginPage } from "./layout.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const problems = [];

function loadAffiliates() {
  const src = fs.readFileSync(new URL("../assets/js/affiliates.js", import.meta.url), "utf8");
  const sandbox = { window: {} };
  vm.runInNewContext(src, sandbox);
  return sandbox.window.AFFILIATES || {};
}

const AFFILIATES = loadAffiliates();
const CYPRUS_KEYS = ["localrent", "kiwitaxi", "welcomepickups"];

function partnerRecord(key) {
  const item = AFFILIATES[key];
  if (!item || typeof item.url !== "string" || !item.url || item.url.startsWith("#")) return null;
  return item;
}

function keysFor(entry) {
  let keys = [];
  if (Array.isArray(entry.partners) && entry.partners.length) keys = entry.partners.slice();
  else if (Array.isArray(entry.affiliates)) keys = entry.affiliates.slice();
  else {
    if (entry.affiliate) keys.push(entry.affiliate);
    if (entry.secondary) keys.push(entry.secondary);
  }
  if (entry.cyprus) keys = keys.concat(CYPRUS_KEYS);
  const seen = new Set();
  return keys.filter((key) => {
    if (seen.has(key) || !partnerRecord(key)) return false;
    seen.add(key);
    return true;
  });
}

function partnerButtons(keys, lang) {
  return keys.map((key, i) => {
    const item = partnerRecord(key);
    const label = item[lang] || item.name || key;
    const cls = i === 0 ? "go" : "go alt";
    return `<a class="${cls}" data-affiliate="${esc(key)}" href="${esc(item.url)}" target="_blank" rel="sponsored nofollow noopener">${esc(label)}</a>`;
  }).join("");
}

function disclosureHtml(lang) {
  const ui = t(lang);
  return `<p class="disclosure">${esc(ui.disclosureShort)} <a href="${pathFor(lang, "/affiliate-disclosure/")}">${esc(ui.disclosure)}</a></p>`;
}

function partnerAside(title, body, keys, lang) {
  const buttons = partnerButtons(keys, lang);
  if (!buttons) return "";
  return `<aside class="cta"><h2>${esc(title)}</h2><p>${esc(body)}</p><div class="cta-btns">${buttons}</div></aside>`;
}

const HUB_TRAVEL_KEYS = ["airalo", "aviasales", "klook", "tiqets"];

function amazonSearch(query) {
  const src = fs.readFileSync(new URL("../assets/js/affiliates.js", import.meta.url), "utf8");
  const tag = src.match(/tag:\s*"([^"]+)"/);
  if (!tag) throw new Error("amazon tag missing from affiliates.js");
  return "https://www.amazon.de/s?k=" + encodeURIComponent(query) + "&tag=" + tag[1];
}

function amazonAside(slug, lang) {
  const block = amazonBlocks[slug];
  if (!block) return "";
  const title = lang === "ru" ? "Поиск на Amazon" : "Searches on Amazon";
  const intro = lang === "ru"
    ? "Это поисковые ссылки на Amazon.de, не отзыв о конкретной модели. Как участник программы Amazon Associates я получаю доход от соответствующих покупок."
    : "These are Amazon.de search links, not a review of one model. As an Amazon Associate I earn from qualifying purchases.";
  const items = block.links.map((link) => {
    const href = amazonSearch(link.query);
    const label = link[lang] || link.en;
    return `<li><a href="${esc(href)}" data-amazon-query="${esc(link.query)}" target="_blank" rel="sponsored nofollow noopener">${esc(label)}</a></li>`;
  }).join("");
  return `<aside class="cta"><h2>${esc(title)}</h2><p>${esc(intro)}</p><ul class="amazon-links">${items}</ul></aside>`;
}

function writeFile(rel, contents) {
  const dest = path.join(root, rel);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.writeFileSync(dest, contents);
}

function linkify(html, lang) {
  return html
    .replace(/href="\{\{href:([a-z0-9-/]+)\}\}"/g, (_, slug) => {
      const pathname = slug.startsWith("/") ? slug : `/${slug}/`;
      return `href="${pathFor(lang, pathname)}"`;
    })
    .replace(/<a href="\{\{aff:([a-z0-9]+)\}\}">([\s\S]*?)<\/a>/g, (_, key, text) => {
      const item = partnerRecord(key);
      if (!item) return text;
      return `<a href="${esc(item.url)}" data-affiliate="${esc(key)}" target="_blank" rel="sponsored nofollow noopener">${text}</a>`;
    });
}

function faqHtml(faq) {
  return `<section class="faq"><h2>${esc(t("en").faq)}</h2>${faq.map((item) => `<details><summary>${esc(item.q)}</summary><p>${esc(item.a)}</p></details>`).join("")}</section>`.replace(
    `<h2>${esc(t("en").faq)}</h2>`,
    ""
  );
}

function toolScripts() {
  return [
    "/assets/js/calc-core.js",
    "/assets/js/wordlists.js",
    "/assets/js/cost-of-living.js",
    "/assets/js/llm-prices.js",
    "/assets/js/ui-LANG.js",
    "/assets/js/qrcode.js",
    "/assets/js/calculators.js"
  ];
}

function embedKeywords(tool, lang) {
  const h = tool[lang].h1.toLowerCase();
  return lang === "ru"
    ? `${h}, ${h} онлайн, бесплатный ${h}, ${h} на русском, расчёт онлайн`
    : `${h}, free ${h}, ${h} online, online ${h} no sign-up, ${h} for website`;
}


function relatedTokens(text) {
  const stop = new Set(["the","a","an","and","or","of","to","in","on","for","with","from","by","at","is","are","calculator","калькулятор","online","онлайн","free","бесплатный"]);
  return new Set(String(text || "").toLowerCase().split(/[^a-zа-яё0-9]+/).filter((w) => w.length >= 3 && !stop.has(w)));
}

function scoreTool(a, b, lang) {
  let score = 0;
  if (a.cluster && a.cluster === b.cluster) score += 80;
  const ta = relatedTokens([a.slug, a[lang]?.h1, a[lang]?.lede].join(" "));
  const tb = relatedTokens([b.slug, b[lang]?.h1, b[lang]?.lede].join(" "));
  for (const w of ta) if (tb.has(w)) score += 8;
  return score;
}

function pickRelatedTools(tool, lang, n = 6) {
  const preferred = (tool.related || []).map((slug) => tools.find((item) => item.slug === slug)).filter(Boolean);
  const rest = tools
    .filter((item) => item.slug !== tool.slug && !preferred.includes(item))
    .map((item) => ({ item, score: scoreTool(tool, item, lang) }))
    .sort((a, b) => b.score - a.score);
  const out = [...preferred];
  for (const { item } of rest) {
    if (out.length >= n) break;
    out.push(item);
  }
  return out.slice(0, n);
}

function pickRelatedArticles(article, lang, n = 6) {
  const linked = (article.tools || []).map((slug) => tools.find((item) => item.slug === slug)).filter(Boolean);
  const others = articles
    .filter((item) => item.slug !== article.slug)
    .map((item) => {
      let score = 0;
      const shared = (item.tools || []).filter((slug) => (article.tools || []).includes(slug)).length;
      score += shared * 40;
      const ta = relatedTokens([article.slug, article[lang]?.h1, article[lang]?.lede].join(" "));
      const tb = relatedTokens([item.slug, item[lang]?.h1, item[lang]?.lede].join(" "));
      for (const w of ta) if (tb.has(w)) score += 8;
      return { item, score };
    })
    .sort((a, b) => b.score - a.score);
  const out = [];
  // Prefer 2–4 sibling articles, fill with tools
  for (const { item } of others) {
    if (out.length >= 4) break;
    out.push({ kind: "article", item });
  }
  for (const item of linked) {
    if (out.length >= n) break;
    out.push({ kind: "tool", item });
  }
  if (out.length < 4) {
    for (const tool of tools) {
      if (out.length >= 4) break;
      if (!out.some((x) => x.kind === "tool" && x.item.slug === tool.slug)) {
        out.push({ kind: "tool", item: tool });
      }
    }
  }
  return out.slice(0, n);
}

function relatedCards(items, lang, ui) {
  return items.map((item) => {
    const href = pathFor(lang, "/" + item.slug + "/");
    return `<article class="card"><h3>${esc(item[lang].h1)}</h3><p>${esc(item[lang].lede)}</p><a class="more" href="${href}">${esc(ui.read)}</a></article>`;
  }).join("");
}

function relatedSection(heading, cards) {
  return `<!-- related:start --><section class="related-pages" aria-labelledby="related-h"><h2 id="related-h" class="sec">${esc(heading)}</h2><div class="grid">${cards}</div></section><!-- related:end -->`;
}

function relatedItemList(name, entries) {
  return {
    "@type": "ItemList",
    name,
    itemListElement: entries.map((entry, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: entry.name,
      url: entry.url
    }))
  };
}

function renderTool(tool, lang) {
  beginPage(lang, `/${tool.slug}/`);
  const copy = tool[lang];
  const ui = t(lang);
  const cluster = clusters[tool.cluster];
  const pathname = `/${tool.slug}/`;
  const crumbs = crumb(lang, [
    { name: ui.home, path: "/" },
    { name: cluster[lang].name, path: `/${cluster.slug}/` },
    { name: copy.h1, path: pathname }
  ]);
  const related = pickRelatedTools(tool, lang);
  const guide = articles.find((item) => item.slug === tool.guide);
  const body = linkify(copy.body, lang);
  const count = words(body);
  if (count < 400 || count > 820) problems.push(`tool ${lang} ${tool.slug}: ${count} words`);
  const buttons = partnerButtons(keysFor(tool), lang);
  const amazon = amazonAside(tool.slug, lang);
  const aside = buttons
    ? `<aside class="cta"><h2>${esc(copy.ctaTitle)}</h2><p>${esc(copy.ctaBody)}</p><div class="cta-btns">${buttons}</div></aside>`
    : "";
  const linked = Boolean(buttons || amazon || body.includes("data-affiliate"));
  const main = `<article class="page"><div class="wrap">
<h1>${esc(copy.h1)}</h1>
<p class="lede">${esc(copy.lede)}</p>
${copy.banner ? `<p class="banner">${esc(copy.banner)}</p>` : ""}
${renderForm(tool.calc, lang)}
${embedBox(tool, lang)}
${linked ? disclosureHtml(lang) : ""}
${aside}
${amazon}
<div class="prose">${body}</div>
<section class="faq"><h2>${esc(ui.faq)}</h2>${copy.faq.map((item) => `<details><summary>${esc(item.q)}</summary><p>${linkify(esc(item.a), lang)}</p></details>`).join("")}</section>
${relatedSection(ui.related, relatedCards(related, lang, ui) + (guide ? `<article class="card"><h3>${esc(guide[lang].h1)}</h3><p>${esc(guide[lang].lede)}</p><a class="more" href="${pathFor(lang, "/blog/" + guide.slug + "/")}">${esc(ui.guide)}</a></article>` : ""))}
</div></article>`;
  const pageUrl = abs(lang, pathname);
  const graph = [
    {
      "@type": "WebApplication",
      name: copy.h1,
      description: copy.description,
      url: pageUrl,
      applicationCategory: tool.category || (tool.cluster === "finance" ? "FinanceApplication" : tool.cluster === "fitness" ? "HealthApplication" : "UtilitiesApplication"),
      operatingSystem: "Any",
      browserRequirements: "Requires JavaScript",
      isAccessibleForFree: true,
      inLanguage: lang,
      offers: { "@type": "Offer", price: "0", priceCurrency: "USD" }
    },
    faqLd(copy.faq),
    breadcrumbLd(lang, [
      { name: ui.home, path: "/" },
      { name: cluster[lang].name, path: `/${cluster.slug}/` },
      { name: copy.h1, path: pathname }
    ])
  ];
  const howTo = howToLd(copy.h1, copy.description, body, pageUrl);
  if (howTo) graph.push(howTo);
  graph.push(relatedItemList(ui.related, related.map((item) => ({ name: item[lang].h1, url: abs(lang, "/" + item.slug + "/") })).concat(guide ? [{ name: guide[lang].h1, url: abs(lang, "/blog/" + guide.slug + "/") }] : [])));
  const jsonld = JSON.stringify({ "@context": "https://schema.org", "@graph": graph });
  const scripts = toolScripts().map((src) => src.replace("LANG", lang));
  if (tool.calc !== "utm") {
    const i = scripts.findIndex((src) => src.endsWith("qrcode.js"));
    scripts.splice(i, 1);
  }
  return page({
    lang,
    pathname,
    title: copy.title,
    description: copy.description,
    crumbs,
    main,
    jsonld,
    extraScripts: scripts,
    extraHead: `<meta name="keywords" content="${esc(embedKeywords(tool, lang))}">` + (isEmbeddable(tool.slug) ? embedHeadLinks(lang) : "")
  });
}

function renderArticle(article, lang) {
  beginPage(lang, `/blog/${article.slug}/`);
  const copy = article[lang];
  const ui = t(lang);
  const pathname = `/blog/${article.slug}/`;
  const body = linkify(copy.body, lang);
  const count = words(body);
  if (count < 1200 || count > 2100) problems.push(`article ${lang} ${article.slug}: ${count} words`);
  const relatedEntries = pickRelatedArticles(article, lang);
  const buttons = partnerButtons(keysFor(article), lang);
  const amazon = amazonAside(article.slug, lang);
  const aside = buttons
    ? `<aside class="cta"><h2>${esc(copy.ctaTitle)}</h2><p>${esc(copy.ctaBody)}</p><div class="cta-btns">${buttons}</div></aside>`
    : "";
  const linked = Boolean(buttons || amazon || body.includes("data-affiliate"));
  const main = `<article class="page"><div class="wrap">
<p class="meta">${esc(ui.updated)}</p>
<h1>${esc(copy.h1)}</h1>
<p class="lede">${esc(copy.lede)}</p>
${linked ? disclosureHtml(lang) : ""}
<div class="prose">${body}</div>
${aside}
${amazon}
<section class="faq"><h2>${esc(ui.faq)}</h2>${copy.faq.map((item) => `<details><summary>${esc(item.q)}</summary><p>${esc(item.a)}</p></details>`).join("")}</section>
${relatedSection(ui.related, relatedEntries.map((entry) => {
      const item = entry.item;
      const href = pathFor(lang, entry.kind === "article" ? "/blog/" + item.slug + "/" : "/" + item.slug + "/");
      return `<article class="card"><h3>${esc(item[lang].h1)}</h3><p>${esc(item[lang].lede)}</p><a class="more" href="${href}">${esc(ui.read)}</a></article>`;
    }).join(""))}
</div></article>`;
  const pageUrl = abs(lang, pathname);
  const graph = [
    {
      "@type": "Article",
      headline: copy.h1,
      description: copy.description,
      datePublished: "2026-11-19",
      dateModified: "2026-11-19",
      inLanguage: lang,
      author: { "@type": "Person", name: "Anna" },
      publisher: { "@type": "Organization", name: t("en").name, url: SITE + "/" },
      mainEntityOfPage: pageUrl
    },
    faqLd(copy.faq),
    breadcrumbLd(lang, [
      { name: ui.home, path: "/" },
      { name: ui.guides, path: "/blog/" },
      { name: copy.h1, path: pathname }
    ])
  ];
  const howTo = howToLd(copy.h1, copy.description, body, pageUrl);
  if (howTo) graph.push(howTo);
  const jsonld = JSON.stringify({ "@context": "https://schema.org", "@graph": graph });
  return page({
    lang,
    pathname,
    title: copy.title,
    description: copy.description,
    crumbs: crumb(lang, [
      { name: ui.home, path: "/" },
      { name: ui.guides, path: "/blog/" },
      { name: copy.h1, path: pathname }
    ]),
    main,
    jsonld
  });
}

function howToLd(name, description, body, url) {
  const chunks = String(body).split(/<h2>/i).slice(1);
  const steps = [];
  for (const chunk of chunks) {
    const end = chunk.search(/<\/h2>/i);
    if (end < 0) continue;
    const stepName = chunk.slice(0, end).replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
    const text = chunk.slice(end).replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
    if (!stepName || !text) continue;
    steps.push({
      "@type": "HowToStep",
      position: steps.length + 1,
      name: stepName,
      text: text.slice(0, 600)
    });
  }
  if (steps.length < 2) return null;
  return { "@type": "HowTo", name, description, url, step: steps };
}

function card(lang, item) {
  const ui = t(lang);
  return `<article class="card"><h2>${esc(item[lang].h1)}</h2><p>${esc(item[lang].lede)}</p><a class="more" href="${pathFor(lang, "/" + item.slug + "/")}">${esc(ui.read)}</a></article>`;
}

function renderHome(lang) {
  beginPage(lang, "/");
  const copy = pageCopy.home[lang];
  const ui = t(lang);
  const groups = Object.values(clusters).map((cluster) => {
    const list = tools.filter((tool) => tool.cluster === cluster.slug);
    const items = list.map((item) => {
      const hay = `${item[lang].h1} ${item[lang].lede} ${item.slug} ${cluster[lang].home}`;
      return `<li data-tool="${esc(hay)}"><a href="${pathFor(lang, "/" + item.slug + "/")}">${esc(item[lang].h1)}</a></li>`;
    }).join("");
    return `<section class="cat" data-cat="${esc(cluster.slug)}"><h2>${esc(cluster[lang].home)}</h2><p class="cat-desc">${esc(cluster[lang].desc)}</p><ul>${items}</ul><a class="hub" href="${pathFor(lang, "/" + cluster.slug + "/")}">${esc(cluster[lang].name)}</a></section>`;
  }).join("");
  const main = `<div class="wrap hero"><h1>${esc(copy.h1)}</h1><p class="lede">${esc(copy.lede)}</p><div class="finder" role="search"><label for="finder"><span>${esc(ui.search)}</span></label><input id="finder" type="search" placeholder="${esc(ui.searchPlaceholder)}" autocomplete="off" enterkeyhint="search"></div><p id="finder-empty" class="finder-empty" hidden>${esc(ui.noMatch)}</p><p class="banner">${esc(ui.disclaimer)}</p></div><div class="wrap"><div class="catalog">${groups}</div><div class="prose">${linkify(copy.body, lang)}</div><section class="faq"><h2>${esc(ui.faq)}</h2>${copy.faq.map((item) => `<details><summary>${esc(item.q)}</summary><p>${esc(item.a)}</p></details>`).join("")}</section></div>`;
  const homeUrl = abs(lang, "/");
  const jsonld = JSON.stringify({
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        name: ui.name,
        url: homeUrl,
        inLanguage: lang,
        description: copy.description,
        publisher: { "@type": "Organization", name: ui.name, url: homeUrl }
      },
      {
        "@type": "Organization",
        name: ui.name,
        url: homeUrl,
        logo: SITE + "/icon-512.png",
        description: copy.description
      },
      faqLd(copy.faq)
    ]
  });
  const extraHead = lang === "en" ? `<meta name="google-site-verification" content="s-0iJOldUS8OhEjahKd_140IjmUAu3QdenCVsJIx-KI" />
<meta name="yandex-verification" content="a2b06268a87bb42b" />
<meta name="msvalidate.01" content="BA1BD1F9BEE60D7C5588821874A737FA" />
` : "";
  return page({ lang, pathname: "/", title: copy.title, description: copy.description, main, jsonld, extraHead });
}

function renderHub(cluster, lang) {
  beginPage(lang, `/${cluster.slug}/`);
  const copy = pageCopy.hubs[cluster.slug][lang];
  const ui = t(lang);
  const list = tools.filter((tool) => tool.cluster === cluster.slug);
  const pathname = `/${cluster.slug}/`;
  const travel = cluster.slug === "relocation"
    ? partnerAside(
      lang === "ru" ? "Партнёры для поездки" : "Travel partners",
      lang === "ru"
        ? "Подсчёт дней, индекс цен и сумма eSIM ничего не бронируют. Airalo продаёт туристические eSIM. Aviasales ищет авиабилеты. Klook собирает экскурсии и развлечения. Tiqets продаёт билеты. Цены меняются. Калькуляторы эти цены не читают."
        : "The day count, the cost index, and the eSIM sum do not book a trip. Airalo sells travel eSIMs. Aviasales searches flights. Klook lists tours and activities. Tiqets sells attraction tickets. Prices change. The calculators do not read those prices.",
      HUB_TRAVEL_KEYS,
      lang
    )
    : "";
  const main = `<article class="page"><div class="wrap"><h1>${esc(copy.h1)}</h1><p class="lede">${esc(copy.lede)}</p><div class="prose">${linkify(copy.body, lang)}</div>${travel ? disclosureHtml(lang) : ""}${travel}<div class="grid">${list.map((item) => card(lang, item)).join("")}</div><section class="faq"><h2>${esc(ui.faq)}</h2>${copy.faq.map((item) => `<details><summary>${esc(item.q)}</summary><p>${esc(item.a)}</p></details>`).join("")}</section></div></article>`;
  const count = words(copy.body);
  if (count < 160) problems.push(`hub ${lang} ${cluster.slug}: ${count} words`);
  return page({
    lang,
    pathname,
    title: copy.title,
    description: copy.description,
    crumbs: crumb(lang, [{ name: ui.home, path: "/" }, { name: copy.h1, path: pathname }]),
    main,
    jsonld: JSON.stringify({
      "@context": "https://schema.org",
      "@graph": [faqLd(copy.faq), breadcrumbLd(lang, [{ name: ui.home, path: "/" }, { name: copy.h1, path: pathname }])]
    })
  });
}

function renderSimple(key, pathname, lang) {
  beginPage(lang, pathname);
  const copy = pageCopy[key][lang];
  const ui = t(lang);
  const body = linkify(copy.body, lang);
  const main = `<article class="page"><div class="wrap"><h1>${esc(copy.h1)}</h1><div class="prose">${body}</div></div></article>`;
  return page({
    lang,
    pathname,
    title: copy.title,
    description: copy.description,
    crumbs: crumb(lang, [{ name: ui.home, path: "/" }, { name: copy.h1, path: pathname }]),
    main,
    jsonld: JSON.stringify({
      "@context": "https://schema.org",
      "@graph": [breadcrumbLd(lang, [{ name: ui.home, path: "/" }, { name: copy.h1, path: pathname }])]
    })
  });
}

function renderBlogIndex(lang) {
  beginPage(lang, "/blog/");
  const copy = pageCopy.blog[lang];
  const ui = t(lang);
  const main = `<div class="page"><div class="wrap"><h1>${esc(copy.h1)}</h1><p class="lede">${esc(copy.lede)}</p><div class="grid">${articles.map((article) => `<article class="card"><h2>${esc(article[lang].h1)}</h2><p>${esc(article[lang].lede)}</p><a class="more" href="${pathFor(lang, "/blog/" + article.slug + "/")}">${esc(ui.read)}</a></article>`).join("")}</div></div></div>`;
  return page({
    lang,
    pathname: "/blog/",
    title: copy.title,
    description: copy.description,
    crumbs: crumb(lang, [{ name: ui.home, path: "/" }, { name: copy.h1, path: "/blog/" }]),
    main
  });
}

function render404(lang) {
  beginPage(lang, "/404.html");
  const copy = lang === "ru"
    ? {
      title: "Страница не найдена | Бесплатные онлайн-калькуляторы",
      description: "Этой страницы на сайте нет. Вернитесь к бесплатным калькуляторам на английском или на русском.",
      h1: "Страница не найдена",
      lede: "Этого адреса на сайте нет.",
      enLink: "Калькуляторы на английском",
      ruLink: "Калькуляторы на русском"
    }
    : {
      title: "Page not found | Free Online Calculators",
      description: "That page is not on this site. Go back to the free calculators in English or Russian.",
      h1: "Page not found",
      lede: "That address is not on this site.",
      enLink: "English calculators",
      ruLink: "Калькуляторы на русском"
    };
  return page({
    lang,
    pathname: "/404.html",
    title: copy.title,
    description: copy.description,
    robots: "noindex",
    main: `<div class="page"><div class="wrap"><h1>${esc(copy.h1)}</h1><p class="lede">${esc(copy.lede)}</p><p><a href="${pathFor("en", "/")}">${esc(copy.enLink)}</a> · <a href="${pathFor("ru", "/")}">${esc(copy.ruLink)}</a></p></div></div>`
  });
}

const urls = [];
function add(lang, pathname) {
  urls.push({ lang, pathname });
}

for (const lang of ["en", "ru"]) {
  const homeRel = lang === "en" ? "index.html" : "ru/index.html";
  writeFile(homeRel, renderHome(lang));
  add(lang, "/");
  for (const cluster of Object.values(clusters)) {
    const rel = lang === "en" ? `${cluster.slug}/index.html` : `ru/${cluster.slug}/index.html`;
    writeFile(rel, renderHub(cluster, lang));
    add(lang, `/${cluster.slug}/`);
  }
  writeFile(lang === "en" ? "blog/index.html" : "ru/blog/index.html", renderBlogIndex(lang));
  add(lang, "/blog/");
  for (const [key, pathname] of [["about", "/about/"], ["privacy", "/privacy-policy/"], ["disclosure", "/affiliate-disclosure/"]]) {
    const rel = (lang === "en" ? "" : "ru/") + pathname.slice(1) + "index.html";
    writeFile(rel, renderSimple(key, pathname, lang));
    add(lang, pathname);
  }
}

for (const tool of tools) {
  for (const lang of ["en", "ru"]) {
    const rel = (lang === "en" ? "" : "ru/") + tool.slug + "/index.html";
    writeFile(rel, renderTool(tool, lang));
    add(lang, `/${tool.slug}/`);
  }
}
for (const tool of tools.filter((item) => isEmbeddable(item.slug))) {
  for (const lang of ["en", "ru"]) {
    writeFile((lang === "en" ? "" : "ru/") + "embed/" + tool.slug + "/index.html", renderEmbedPage(tool, lang));
  }
}
for (const lang of ["en", "ru"]) {
  writeFile((lang === "en" ? "" : "ru/") + "embed/index.html", renderEmbedLanding(tools, lang));
  add(lang, "/embed/");
}
for (const article of articles) {
  for (const lang of ["en", "ru"]) {
    const rel = (lang === "en" ? "" : "ru/") + "blog/" + article.slug + "/index.html";
    writeFile(rel, renderArticle(article, lang));
    add(lang, `/blog/${article.slug}/`);
  }
}
writeFile("404.html", render404("en"));
writeFile("ru/404.html", render404("ru"));

const body = urls.map((item) => {
  const loc = abs(item.lang, item.pathname);
  const en = abs("en", item.pathname);
  const ru = abs("ru", item.pathname);
  return `  <url>
    <loc>${loc}</loc>
    <lastmod>2026-11-25</lastmod>
    <xhtml:link rel="alternate" hreflang="en" href="${en}"/>
    <xhtml:link rel="alternate" hreflang="ru" href="${ru}"/>
    <xhtml:link rel="alternate" hreflang="x-default" href="${en}"/>
  </url>`;
}).join("\n");
writeFile("sitemap.xml", `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">
${body}
</urlset>
`);
writeFile("robots.txt", `User-agent: *\nAllow: /\n\nSitemap: ${SITE}/sitemap.xml\n`);
writeFile("site.webmanifest", JSON.stringify({
  name: "Free Online Calculators",
  short_name: "Calculators",
  start_url: "./",
  scope: "./",
  display: "standalone",
  background_color: "#f4f7f8",
  theme_color: "#0f3d3b",
  lang: "en",
  icons: [
    { src: "icon-192.png", sizes: "192x192", type: "image/png" },
    { src: "icon-512.png", sizes: "512x512", type: "image/png" },
    { src: "favicon.svg", sizes: "any", type: "image/svg+xml" }
  ]
}, null, 2));
writeFile(".nojekyll", "");

function assertNoPlaceholders() {
  const needle = "#" + "AFFILIATE";
  const bad = [];
  function walk(dir) {
    for (const ent of fs.readdirSync(dir, { withFileTypes: true })) {
      if (ent.name === "node_modules" || ent.name === ".git") continue;
      const full = path.join(dir, ent.name);
      if (ent.isDirectory()) walk(full);
      else if (/\.(html|js|mjs|md)$/.test(ent.name)) {
        const text = fs.readFileSync(full, "utf8");
        if (text.includes(needle)) bad.push(path.relative(root, full));
      }
    }
  }
  walk(root);
  if (bad.length) problems.push("affiliate placeholder remains in " + bad.join(", "));
}

assertNoPlaceholders();

if (problems.length) {
  console.error(problems.join("\n"));
  process.exit(1);
}
console.log("pages", urls.length);
