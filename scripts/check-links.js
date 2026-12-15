const fs = require("fs");
const path = require("path");

const root = "D:\\TXX\\Desktop\\ISOLib\\out";
const htmlFiles = [];

function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else if (entry.name.endsWith(".html")) htmlFiles.push(full);
  }
}
walk(root);

const exists = (urlPath) => {
  const clean = urlPath.split("#")[0].split("?")[0];
  if (!clean.startsWith("/")) return true;
  const candidates = [
    path.join(root, clean),
    path.join(root, clean, "index.html"),
    path.join(root, clean.replace(/\/$/, "") + ".html"),
  ];
  return candidates.some((c) => fs.existsSync(c));
};

let checked = 0;
const broken = [];
for (const file of htmlFiles) {
  const html = fs.readFileSync(file, "utf8");
  const hrefs = [...html.matchAll(/href="(\/[^"']*)"/g)].map((m) => m[1]);
  for (const href of hrefs) {
    checked++;
    if (!exists(href)) broken.push(`${path.basename(path.dirname(file))} -> ${href}`);
  }
}

console.log("pages:", htmlFiles.length, "internal links:", checked);
const uniq = [...new Set(broken)];
console.log("broken:", uniq.length ? uniq.slice(0, 40) : "none");
