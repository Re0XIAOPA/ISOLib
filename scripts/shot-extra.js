const { chromium } = require("playwright-core");

(async () => {
  const browser = await chromium.launch({
    executablePath: "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  });
  const mobile = await browser.newPage({ viewport: { width: 390, height: 844 } });
  await mobile.goto("http://localhost:4173/cn/", { waitUntil: "networkidle" });
  await mobile.screenshot({ path: "D:\\TXX\\Desktop\\ISOLib\\docs\\preview\\mobile-home.png", fullPage: true });

  const desk = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await desk.goto("http://localhost:4173/en/release/win11-25h2-zh-cn-x64/", { waitUntil: "networkidle" });
  await desk.screenshot({ path: "D:\\TXX\\Desktop\\ISOLib\\docs\\preview\\release-en.png", fullPage: true });
  await desk.goto("http://localhost:4173/en/status/", { waitUntil: "networkidle" });
  await desk.screenshot({ path: "D:\\TXX\\Desktop\\ISOLib\\docs\\preview\\status-en.png", fullPage: true });

  console.log("ok");
  await browser.close();
})();
