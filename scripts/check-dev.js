const { chromium } = require("playwright-core");

(async () => {
  const browser = await chromium.launch({
    executablePath: "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));

  const paths = [
    "/cn/", "/cn/status/", "/cn/faq/", "/cn/changelog/", "/cn/product/windows-11/",
    "/cn/release/win11-25h2-zh-cn-x64/", "/cn/browse/windows/", "/cn/about/",
    "/en/", "/en/status/", "/en/faq/", "/en/changelog/",
  ];

  for (const path of paths) {
    const res = await page.goto("http://localhost:3000" + path, { waitUntil: "networkidle" });
    console.log(path, res.status());
  }

  // 走一遍向导，确认交互和滚动都正常
  await page.goto("http://localhost:3000/cn/", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Windows", exact: false }).first().click();
  await page.waitForTimeout(500);
  await page.getByRole("button", { name: /Windows 11/ }).first().click();
  await page.waitForTimeout(500);
  await page.locator(".option-pill").filter({ hasText: "25H2" }).first().click();
  await page.waitForTimeout(700);
  console.log("steps:", await page.locator(".step-block").count());
  console.log("scrollY:", await page.evaluate(() => Math.round(window.scrollY)));

  console.log("errors:", errors.length ? errors : "none");
  await browser.close();
})();
