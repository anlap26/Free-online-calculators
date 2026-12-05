// Embeddable versions of the most used calculators.
// /embed/<slug>/ (en) and /ru/embed/<slug>/ (ru): the form and result only, no site chrome,
// not indexed, framing allowed. The page of each calculator gets an "Embed this calculator" box
// with copy-paste iframe code and a visible, followed backlink. /embed/ lists all of them.
import { SITE, GA4_ID, abs, asset, beginPage, pathFor, t, esc, crumb, breadcrumbLd, page } from "./layout.mjs";
import { renderForm } from "./forms.mjs";

// slug -> iframe height in px (measured with the result showing, at 680px wide; long tables scroll inside the frame)
export const EMBED = {
  "mortgage-calculator": 1200,
  "loan-calculator": 1100,
  "compound-interest-calculator": 1200,
  "simple-interest-calculator": 960,
  "inflation-calculator": 1200,
  "fire-calculator": 1200,
  "margin-markup-calculator": 960,
  "bmi-calculator": 700,
  "calorie-calculator": 1050,
  "body-fat-calculator": 870,
  "percentage-calculator": 600,
  "age-calculator": 650,
  "date-calculator": 740,
  "unit-converter": 600,
  "business-days-calculator": 1050
};

const COPY = {
  en: {
    fine: "Arithmetic only, not financial or medical advice.",
    powered: "Powered by Free Online Calculators",
    anchor: "Calculator by Free Online Calculators",
    box: "Embed this calculator",
    boxLede: "Put this calculator on your own site or blog. It is free. Paste the code below into your page. The link under the frame must stay.",
    copy: "Copy code",
    copied: "Copied",
    landingTitle: "Embed free calculators on your website | Free Online Calculators",
    landingDesc: "Free embeddable calculators for your site or blog: mortgage, loan, compound interest, BMI, calorie, percentage, age and more. Copy one iframe snippet. No sign-up.",
    landingH1: "Embed free calculators on your website",
    landingLede: "Each calculator below works inside an iframe and runs in the visitor's browser. Copy the snippet, paste it into your page, and keep the link under the frame.",
    keywords: (name) => `embed ${name.toLowerCase()}, ${name.toLowerCase()} widget, free ${name.toLowerCase()} for website, iframe calculator, embeddable calculator`,
    landingKeywords: "embeddable calculators, calculator widget for website, free iframe calculators, embed mortgage calculator, embed BMI calculator, calculator for blog",
    open: "Open the full calculator",
    preview: "Preview the embed"
  },
  ru: {
    fine: "Только арифметика, не финансовая и не медицинская рекомендация.",
    powered: "Работает на «Бесплатные онлайн-калькуляторы»",
    anchor: "Калькулятор от «Бесплатные онлайн-калькуляторы»",
    box: "Вставить калькулятор на свой сайт",
    boxLede: "Разместите этот калькулятор на своём сайте или в блоге. Это бесплатно. Вставьте код ниже на страницу. Ссылка под рамкой должна остаться.",
    copy: "Копировать код",
    copied: "Скопировано",
    landingTitle: "Встроить бесплатные калькуляторы на сайт | Бесплатные онлайн-калькуляторы",
    landingDesc: "Бесплатные калькуляторы для вашего сайта или блога: ипотека, кредит, сложный процент, ИМТ, калории, проценты, возраст и другие. Скопируйте код iframe. Без регистрации.",
    landingH1: "Встроить бесплатные калькуляторы на сайт",
    landingLede: "Каждый калькулятор ниже работает в iframe и считает в браузере посетителя. Скопируйте код, вставьте на страницу и оставьте ссылку под рамкой.",
    keywords: (name) => `встроить ${name.toLowerCase()}, ${name.toLowerCase()} для сайта, виджет ${name.toLowerCase()}, калькулятор iframe, бесплатный калькулятор на сайт`,
    landingKeywords: "встроить калькулятор на сайт, виджет калькулятора, калькулятор iframe, ипотечный калькулятор для сайта, калькулятор ИМТ на сайт",
    open: "Открыть полный калькулятор",
    preview: "Посмотреть встраивание"
  }
};

export function isEmbeddable(slug) {
  return Object.prototype.hasOwnProperty.call(EMBED, slug);
}

function embedPathname(slug) {
  return `/embed/${slug}/`;
}

export function snippet(tool, lang, width = "100%", height = EMBED[tool.slug]) {
  const c = COPY[lang];
  const src = abs(lang, embedPathname(tool.slug));
  const full = abs(lang, `/${tool.slug}/`);
  return `<iframe src="${src}" width="${width}" height="${height}" style="border:0;max-width:100%" loading="lazy" title="${esc(tool[lang].h1)}"></iframe>\n<p><a href="${full}">${esc(c.anchor)}</a></p>`;
}

// Box on the calculator page. Uses the existing [data-copy] handler in site.js.
export function embedBox(tool, lang) {
  if (!isEmbeddable(tool.slug)) return "";
  const c = COPY[lang];
  const id = `embed-code-${tool.slug}`;
  return `<section class="embed-box" id="embed" aria-labelledby="embed-h"><h2 id="embed-h">${esc(c.box)}</h2><p>${esc(c.boxLede)}</p>
<textarea id="${id}" readonly rows="5" spellcheck="false" aria-label="${esc(c.box)}">${esc(snippet(tool, lang))}</textarea>
<p><button type="button" class="go" data-copy="${id}" data-copied="${esc(c.copied)}">${esc(c.copy)}</button> <a href="${pathFor(lang, embedPathname(tool.slug))}">${esc(c.preview)}</a> · <a href="${pathFor(lang, "/embed/")}">${esc(c.landingH1)}</a></p></section>`;
}

export function embedHeadLinks(lang) {
  return `<link rel="stylesheet" href="${asset("/assets/css/embed.css")}">`;
}

// The frame document. Relative paths, no header, footer, ads or affiliate blocks.
export function renderEmbedPage(tool, lang) {
  const pathname = embedPathname(tool.slug);
  beginPage(lang, pathname);
  const c = COPY[lang];
  const copy = tool[lang];
  const full = abs(lang, `/${tool.slug}/`);
  const canonical = abs(lang, pathname);
  const ld = {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: copy.h1,
    description: copy.description,
    url: full,
    applicationCategory: tool.category || "UtilitiesApplication",
    operatingSystem: "Any",
    isAccessibleForFree: true,
    inLanguage: lang,
    keywords: COPY[lang].keywords(copy.h1),
    offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
    publisher: { "@type": "Organization", name: t("en").name, url: SITE + "/" }
  };
  const scripts = ["/assets/js/calc-core.js", `/assets/js/ui-${lang}.js`, "/assets/js/calculators.js"];
  return `<!doctype html>
<html lang="${lang}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex,follow">
<meta http-equiv="Content-Security-Policy" content="frame-ancestors *;">
<title>${esc(copy.h1)} | ${esc(t(lang).name)}</title>
<meta name="description" content="${esc(copy.description)}">
<meta name="keywords" content="${esc(c.keywords(copy.h1))}">
<link rel="canonical" href="${canonical}">
<script>
window.dataLayer=window.dataLayer||[];
function gtag(){dataLayer.push(arguments);}
gtag('consent','default',{'ad_storage':'denied','ad_user_data':'denied','ad_personalization':'denied','analytics_storage':'denied','wait_for_update':500});
try{if(localStorage.getItem('foc-consent')==='accepted'){gtag('consent','update',{'ad_storage':'granted','ad_user_data':'granted','ad_personalization':'granted','analytics_storage':'granted'});}}catch(err){}
</script>
<script async src="https://www.googletagmanager.com/gtag/js?id=${GA4_ID}"></script>
<script>gtag("js",new Date());gtag("config","${GA4_ID}",{embedded:"yes"});</script>
<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, "\\u003c")}</script>
<link rel="stylesheet" href="${asset("/assets/css/site.css")}">
<link rel="stylesheet" href="${asset("/assets/css/embed.css")}">
<script>(function(){try{var s=localStorage.getItem("foc-theme");if(s==="light"||s==="dark")document.documentElement.setAttribute("data-theme",s);}catch(e){}})();</script>
</head>
<body class="embed">
<main id="main" class="embed-main">
<h1>${esc(copy.h1)}</h1>
${renderForm(tool.calc, lang)}
<p class="embed-credit"><a href="${full}" target="_top">${esc(c.powered)}</a></p>
<p class="fine">${esc(c.fine)}</p>
</main>
${scripts.map((s) => `<script defer src="${asset(s)}"></script>`).join("\n")}
</body>
</html>
`;
}

export function renderEmbedLanding(tools, lang) {
  const pathname = "/embed/";
  beginPage(lang, pathname);
  const c = COPY[lang];
  const ui = t(lang);
  const list = tools.filter((tool) => isEmbeddable(tool.slug));
  const blocks = list.map((tool) => `<section class="embed-item"><h2>${esc(tool[lang].h1)}</h2><p>${esc(tool[lang].lede)}</p>
<p><a href="${pathFor(lang, `/${tool.slug}/`)}">${esc(c.open)}</a> · <a href="${pathFor(lang, embedPathname(tool.slug))}">${esc(c.preview)}</a></p>
<textarea readonly rows="5" spellcheck="false" aria-label="${esc(tool[lang].h1)}">${esc(snippet(tool, lang))}</textarea></section>`).join("\n");
  const main = `<article class="page"><div class="wrap"><h1>${esc(c.landingH1)}</h1><p class="lede">${esc(c.landingLede)}</p><div class="embed-list">${blocks}</div></div></article>`;
  const crumbs = [{ name: ui.home, path: "/" }, { name: c.landingH1, path: pathname }];
  const jsonld = JSON.stringify({
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "WebPage", name: c.landingH1, description: c.landingDesc, url: abs(lang, pathname), inLanguage: lang, keywords: c.landingKeywords },
      {
        "@type": "ItemList",
        itemListElement: list.map((tool, i) => ({ "@type": "ListItem", position: i + 1, name: tool[lang].h1, url: abs(lang, `/${tool.slug}/`) }))
      },
      breadcrumbLd(lang, crumbs)
    ]
  });
  return page({
    lang,
    pathname,
    title: c.landingTitle,
    description: c.landingDesc,
    crumbs: crumb(lang, crumbs),
    main,
    jsonld,
    extraHead: `<meta name="keywords" content="${esc(c.landingKeywords)}">\n${embedHeadLinks(lang)}`
  });
}
