/* eslint-disable no-undef */
import fs from "node:fs";
import path from "node:path";

const target = path.resolve(
  "node_modules/zotero-plugin-scaffold/dist/shared/zotero-plugin-scaffold.qsx_2VJx.mjs",
);

try {
  if (!fs.existsSync(target)) {
    process.exit(0);
  }

  const source = fs.readFileSync(target, "utf8");
  const fixed = source.replaceAll("stdout.grey(", "stdout.gray(");

  if (fixed !== source) {
    fs.writeFileSync(target, fixed, "utf8");
    console.log("Applied scaffold color compatibility patch (grey -> gray).");
  }
} catch (error) {
  console.warn("Skipping scaffold compatibility patch:", error);
}

try {
  const katexCssSrc = path.resolve("node_modules/katex/dist/katex.min.css");
  const katexFontsSrc = path.resolve("node_modules/katex/dist/fonts");
  const katexCssDst = path.resolve("addon/content/katex.min.css");
  const katexFontsDst = path.resolve("addon/content/fonts");

  if (fs.existsSync(katexCssSrc)) {
    fs.copyFileSync(katexCssSrc, katexCssDst);
    const css = fs
      .readFileSync(katexCssDst, "utf8")
      .replaceAll(
        "url(fonts/",
        "url(chrome://zoteroaipdfassistant/content/fonts/",
      );
    fs.writeFileSync(katexCssDst, css, "utf8");
  }

  if (fs.existsSync(katexFontsSrc)) {
    fs.mkdirSync(katexFontsDst, { recursive: true });
    for (const file of fs.readdirSync(katexFontsSrc)) {
      fs.copyFileSync(
        path.join(katexFontsSrc, file),
        path.join(katexFontsDst, file),
      );
    }
  }
} catch (error) {
  console.warn("Skipping KaTeX asset sync:", error);
}
