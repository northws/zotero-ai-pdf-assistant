import katex from "katex";

function escapeHtml(input: string): string {
  return input
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function escapeAttr(input: string): string {
  return escapeHtml(input).replaceAll("`", "&#96;");
}

function sanitizeUrl(url: string): string {
  const trimmed = url.trim();
  if (/^(https?:|mailto:)/i.test(trimmed)) {
    return trimmed;
  }
  return "#";
}

function renderInline(input: string): string {
  const tokens: string[] = [];
  const pushToken = (html: string) => {
    const key = `@@TOKEN_${tokens.length}@@`;
    tokens.push(html);
    return key;
  };

  // Render inline math first and protect generated HTML from subsequent escaping.
  const protectedInput = input.replace(/\$([^$\n]+)\$/g, (_m, expr) => {
    try {
      return pushToken(
        katex.renderToString(expr.trim(), {
          throwOnError: false,
          displayMode: false,
          output: "mathml",
        }),
      );
    } catch (_error) {
      return `$${expr}$`;
    }
  });

  let out = escapeHtml(protectedInput);
  out = out.replace(/`([^`]+)`/g, "<code>$1</code>");
  out = out.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  out = out.replace(/\*([^*]+)\*/g, "<em>$1</em>");
  out = out.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_m, text, url) => {
    const safeUrl = escapeAttr(sanitizeUrl(url));
    return `<a href="${safeUrl}" target="_blank" rel="noopener noreferrer">${text}</a>`;
  });
  out = out.replace(/@@TOKEN_(\d+)@@/g, (_m, idx) => tokens[Number(idx)] || "");
  return out;
}

export function renderMarkdownToHtml(markdown: string): string {
  const text = (markdown || "")
    .replace(/\r\n?/g, "\n")
    .replace(/\\\(([^\n]+?)\\\)/g, (_m, expr) => `$${expr}$`)
    .replace(/\\\[([\s\S]*?)\\\]/g, (_m, expr) => `$$\n${expr}\n$$`);
  const lines = text.split("\n");
  const html: string[] = [];

  let inCode = false;
  let codeLang = "";
  let codeLines: string[] = [];
  let inMathBlock = false;
  let mathLines: string[] = [];
  let listType: "ul" | "ol" | "" = "";

  const closeList = () => {
    if (listType) {
      html.push(`</${listType}>`);
      listType = "";
    }
  };

  const flushCode = () => {
    const code = escapeHtml(codeLines.join("\n"));
    const klass = codeLang ? ` class="language-${escapeAttr(codeLang)}"` : "";
    html.push(`<pre><code${klass}>${code}</code></pre>`);
    codeLines = [];
    codeLang = "";
  };

  const flushMath = () => {
    const expr = mathLines.join("\n").trim();
    if (!expr) {
      mathLines = [];
      return;
    }

    try {
      html.push(
        `<div class="math-block">${katex.renderToString(expr, {
          throwOnError: false,
          displayMode: true,
          output: "mathml",
        })}</div>`,
      );
    } catch (_error) {
      html.push(`<pre><code>${escapeHtml(expr)}</code></pre>`);
    }
    mathLines = [];
  };

  for (const line of lines) {
    const fence = line.match(/^```\s*([\w-]+)?\s*$/);
    if (fence) {
      closeList();
      if (!inCode) {
        inCode = true;
        codeLang = fence[1] || "";
        codeLines = [];
      } else {
        inCode = false;
        flushCode();
      }
      continue;
    }

    const trimmed = line.trim();
    if (trimmed === "$$") {
      closeList();
      if (!inMathBlock) {
        inMathBlock = true;
        mathLines = [];
      } else {
        inMathBlock = false;
        flushMath();
      }
      continue;
    }

    const inlineMathBlock = line.match(/^\$\$(.+)\$\$$/);
    if (!inMathBlock && inlineMathBlock) {
      closeList();
      mathLines = [inlineMathBlock[1]];
      flushMath();
      continue;
    }

    if (inCode) {
      codeLines.push(line);
      continue;
    }

    if (inMathBlock) {
      mathLines.push(line);
      continue;
    }

    if (!line.trim()) {
      closeList();
      continue;
    }

    const heading = line.match(/^(#{1,6})\s+(.+)$/);
    if (heading) {
      closeList();
      const level = heading[1].length;
      html.push(`<h${level}>${renderInline(heading[2])}</h${level}>`);
      continue;
    }

    const unordered = line.match(/^[-*+]\s+(.+)$/);
    if (unordered) {
      if (listType !== "ul") {
        closeList();
        listType = "ul";
        html.push("<ul>");
      }
      html.push(`<li>${renderInline(unordered[1])}</li>`);
      continue;
    }

    const ordered = line.match(/^\d+\.\s+(.+)$/);
    if (ordered) {
      if (listType !== "ol") {
        closeList();
        listType = "ol";
        html.push("<ol>");
      }
      html.push(`<li>${renderInline(ordered[1])}</li>`);
      continue;
    }

    closeList();
    html.push(`<p>${renderInline(line)}</p>`);
  }

  closeList();
  if (inCode) {
    flushCode();
  }
  if (inMathBlock) {
    flushMath();
  }

  return html.join("\n");
}
