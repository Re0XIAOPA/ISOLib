const { chromium } = require("playwright-core");
const fs = require("fs");
const BASE = process.argv[2] || "http://localhost:4173";
const OUT = "D:\\TXX\\Desktop\\ISOLib\\docs\\preview";

(async () => {
  const browser = await chromium.launch({
    executablePath: "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));

  const pages = [
    ["home-cn", "/", "full"],
    ["home-en", "/en", "full"],
    ["product", "/cn/windows/windows-11", "full"],
    ["release", "/cn/windows/windows-11/25h2/multi-edition/zh-cn/x64", "full"],
    ["faq", "/cn/faq", "full"],
    ["changelog", "/cn/changelog", "full"],
    ["status", "/cn/status", "full"],
  ];

  for (const [name, path] of pages) {
    const res = await page.goto(BASE + path, { waitUntil: "networkidle" });
    await page.waitForTimeout(300);
    await page.screenshot({ path: `${OUT}/${name}.png`, fullPage: true });
    console.log(name, res.status());
  }

  // flow
  await page.goto(BASE + "/", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Windows", exact: false }).first().click();
  await page.waitForTimeout(600);
  await page.getByRole("button", { name: /Windows 11/ }).first().click();
  await page.waitForTimeout(600);
  await page.locator(".option-pill").filter({ hasText: "25H2" }).first().click();
  await page.waitForTimeout(600);
  // 同一版本有多个语言/架构时，先选镜像再截图，覆盖完整五步
  const variant = page.locator(".option-pill").filter({ hasText: "简体中文" }).first();
  if (await variant.count()) {
    await variant.click();
    await page.waitForTimeout(600);
  }
  await page.screenshot({ path: `${OUT}/flow-4.png`, fullPage: true });

  console.log("errors:", errors.length ? errors : "none");
  await browser.close();
})();
