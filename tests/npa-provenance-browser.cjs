"use strict";
const assert = require("node:assert/strict");
const { chromium } = require("playwright");
const base = (process.env.SMOKE_BASE_URL || "http://127.0.0.1:4173").replace(/\/$/, "");
const targets = [
  ["fz-323", "https://publication.pravo.gov.ru/Document/View/0001201111220007"],
  ["fz-3", "http://publication.pravo.gov.ru/Document/View/000120110200009"],
  ["prikaz-220n", "https://publication.pravo.gov.ru/document/0001202405310015"]
];
const cases = {
  ru: [
    ["Статья 31: учебный текст. Ссылка ведёт на первоначальное опубликование закона 2011 года, а не на сводную редакцию. Сверка действующей редакции на дату выпуска не подтверждена.", "Первоначальное официальное опубликование (2011)"],
    ["Статьи 12, 14, 19 и 27: учебный текст. Исходная ссылка сохранена для справки; её доступность и сверка действующей редакции на дату выпуска не подтверждены.", "Справочная ссылка (доступность не подтверждена)"],
    ["Зарегистрирован в Минюсте России 31.05.2024 № 78363. Вступает в силу с 1 сентября 2024 года. Пунктом 2 приказа признаны утратившими силу приказ Минздравсоцразвития России от 04.05.2012 № 477н и приказ Минздрава России от 07.11.2012 № 586н. Текст приведён для обучения. Ссылка ведёт на первоначальное опубликование приказа, а не на сводную редакцию. Сверка действующей редакции на дату выпуска не подтверждена.", "Первоначальное официальное опубликование"]
  ],
  en: [
    ["Article 31: educational text. The link is to the original 2011 publication, not a consolidated version. Verification against the version in force on the release date is pending.", "Original official publication (2011)"],
    ["Articles 12, 14, 19 and 27: educational text. The existing link is retained for reference; its availability and verification against the version in force on the release date are unconfirmed.", "Reference link (availability unconfirmed)"],
    ["Registered with the Ministry of Justice of Russia on 31.05.2024 under No. 78363. Enters into force on 1 September 2024. By paragraph 2 of the Order, Order No. 477n of the Ministry of Health and Social Development of Russia of 04.05.2012 and Order No. 586n of the Ministry of Health of Russia of 07.11.2012 are recognised as no longer in force. Educational text. The link is to the original publication of the order, not a consolidated version. Verification against the version in force on the release date is pending.", "Original official publication"]
  ],
  zh: [
    ["第31条：教学文本。链接指向2011年首次公布的版本，并非汇编版本。尚未核实发布之日有效的版本。", "首次正式公布（2011年）"],
    ["第12、14、19和27条：教学文本。保留现有链接供参考，尚未核实链接的可访问性，也未核实发布之日有效的版本。", "参考链接（可访问性未核实）"],
    ["于2024年5月31日在俄罗斯司法部注册，编号为78363。于2024年9月1日生效。该命令第2条宣布俄罗斯卫生和社会发展部2012年5月4日第477n号命令和俄罗斯卫生部2012年11月7日第586n号命令失效。 教学文本。链接指向该命令首次正式公布的文本，并非汇编版本。尚未核实发布之日有效的版本。", "首次正式公布"]
  ]
};

(async () => {
  const b = await chromium.launch({ args: ["--no-sandbox"],
    ...(process.env.CHROMIUM_PATH ? { executablePath: process.env.CHROMIUM_PATH } : {}) });
  try {
    for (const [locale, width] of [["ru", 1280], ["en", 390], ["zh", 320]]) {
      const c = await b.newContext({ serviceWorkers: "block", viewport: { width, height: 844 } });
      try {
        await c.addInitScript(lang => localStorage.setItem("pp-lang", lang), locale);
        // Never open or request the legal-source anchors. This test checks their raw DOM attributes.
        await c.route("**://publication.pravo.gov.ru/**", route => route.abort());
        const page = await c.newPage();
        await page.goto(base + "/npa.html");
        for (const [i, [id, url]] of targets.entries()) {
          const doc = page.locator("#doc-" + id);
          const meta = doc.locator(".npa-doc-head .meta");
          const source = doc.locator(".npa-body > .search-meta > a");
          await meta.waitFor({state: "visible"});
          await source.waitFor({state: "visible"});
          assert.equal(await page.locator("html").getAttribute("lang"), locale);
          assert.equal((await meta.innerText()).trim(), cases[locale][i][0], locale + " " + id + " meta text");
          assert.equal((await source.innerText()).trim(), cases[locale][i][1], locale + " " + id + " source label");
          assert.equal(await source.getAttribute("href"), url, locale + " " + id + " unchanged source href");
        }
        console.log(locale + ": all three provenance labels and unchanged href strings verified");
      } finally { await c.close(); }
    }
  } finally { await b.close(); }
})().catch(err => { console.error(err); process.exitCode = 1; });

