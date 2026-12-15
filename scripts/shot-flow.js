const { chromium } = require("playwright-core");

(async () => {
  const browser = await chromium.launch({
    executablePath: "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    args: ["--hide-scrollbars"],
  });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
  page.on("console", (m) => { if (m.type() === "error") console.log("CONSOLE:", m.text()); });
  page.on("pageerror", (e) => console.log("PAGEERROR:", e.message));

  await page.goto("http://localhost:4173/cn/", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Windows", exact: false }).first().click();
  await page.waitForTimeout(900);
  await page.screenshot({ path: "D:\\TXX\\Desktop\\ISOLib\\docs\\preview\\flow-2.png", fullPage: true });

  await page.getByRole("button", { name: /Windows 11/ }).first().click();
  await page.waitForTimeout(900);
  await page.screenshot({ path: "D:\\TXX\\Desktop\\ISOLib\\docs\\preview\\flow-3.png", fullPage: true });

  await page.locator(".option-pill").filter({ hasText: "25H2" }).first().click();
  await page.waitForTimeout(900);
  await page.screenshot({ path: "D:\\TXX\\Desktop\\ISOLib\\docs\\preview\\flow-4.png", fullPage: true });

  console.log("sections:", await page.locator(".step-block").count());
  await browser.close();
})();
