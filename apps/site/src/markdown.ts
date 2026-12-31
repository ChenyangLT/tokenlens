import MarkdownIt from "markdown-it";
import hljs from "highlight.js/lib/common";

export interface TocItem {
  id: string;
  text: string;
  level: number;
}

const LANG_ALIAS: Record<string, string> = {
  js: "javascript",
  ts: "typescript",
  sh: "bash",
  shell: "bash",
  txt: "text",
};

const LANG_LABEL: Record<string, string> = {
  js: "JavaScript",
  javascript: "JavaScript",
  ts: "TypeScript",
  typescript: "TypeScript",
  json: "JSON",
  bash: "Shell",
  shell: "Shell",
  text: "文本",
  html: "HTML",
  css: "CSS",
  http: "HTTP",
};

function slugify(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/<[^>]+>/g, "")
    .replace(/[^\p{L}\p{N}\s_-]/gu, "")
    .trim()
    .replace(/\s+/g, "-");
}

function stripFrontMatter(source: string): string {
  let out = source.replace(/\r\n/g, "\n");
  // 去掉文首 H1（由官网页头统一渲染）
  out = out.replace(/^# [^\n]*\n+/, "");
  // 去掉原 Markdown 里的「目录」区块（官网侧栏已提供完整目录）
  const tocStart = out.indexOf("## 目录");
  if (tocStart >= 0) {
    const after = out.indexOf("\n---", tocStart);
    if (after >= 0) out = out.slice(0, tocStart) + out.slice(after + 4);
  }
  return out;
}

export function renderPluginDocs(raw: string): { html: string; toc: TocItem[] } {
  const source = stripFrontMatter(raw);
  const md = new MarkdownIt({ html: false, linkify: true, breaks: false, typographer: false });
  const slugCounts = new Map<string, number>();

  md.core.ruler.push("heading_ids", (state) => {
    const toc: TocItem[] = [];
    const tokens = state.tokens;
    for (let i = 0; i < tokens.length; i++) {
      const token = tokens[i];
      if (token.type !== "heading_open") continue;
      const inline = tokens[i + 1];
      let text = "";
      if (inline?.children) {
        for (const child of inline.children) {
          if (child.type === "text" || child.type === "code_inline") text += child.content;
        }
      }
      if (!text) text = inline?.content ?? "";
      let slug = slugify(text);
      if (!slug) slug = "section";
      const seen = slugCounts.get(slug) ?? 0;
      slugCounts.set(slug, seen + 1);
      if (seen > 0) slug = slug + "-" + seen;
      token.attrSet("id", slug);
      if (token.tag === "h2" || token.tag === "h3") {
        toc.push({ id: slug, text, level: Number(token.tag.slice(1)) });
      }
    }
    (state.env as { toc?: TocItem[] }).toc = toc;
    return true;
  });

  md.renderer.rules.fence = (tokens, idx) => {
    const token = tokens[idx];
    const info = (token.info || "").trim().split(/\s+/)[0]?.toLowerCase() ?? "";
    const lang = LANG_ALIAS[info] ?? info;
    const label = LANG_LABEL[lang] ?? (info ? info.toUpperCase() : "文本");
    const escapedLabel = md.utils.escapeHtml(label);
    const langClass = lang ? " language-" + md.utils.escapeHtml(lang) : "";
    let body: string;
    if (lang && lang !== "text" && hljs.getLanguage(lang)) {
      body = hljs.highlight(token.content, { language: lang, ignoreIllegals: true }).value;
    } else {
      body = md.utils.escapeHtml(token.content);
    }
    return (
      '<div class="code-block" data-lang="' + escapedLabel + '">' +
      '<div class="code-head"><span class="code-lang">' + escapedLabel + "</span>" +
      '<button class="code-copy" type="button" aria-label="复制代码">复制</button></div>' +
      '<pre><code class="hljs' + langClass + '">' + body + "</code></pre></div>\n"
    );
  };

  md.renderer.rules.table_open = () => '<div class="md-table-wrap"><table>\n';
  md.renderer.rules.table_close = () => "</table></div>\n";

  md.renderer.rules.link_open = (tokens, idx, options, env, self) => {
    const href = String(tokens[idx].attrGet("href") ?? "");
    if (/^(https?:)?\/\//.test(href)) {
      tokens[idx].attrSet("target", "_blank");
      tokens[idx].attrSet("rel", "noopener noreferrer");
    }
    return self.renderToken(tokens, idx, options);
  };

  const env: { toc?: TocItem[] } = {};
  let html = md.render(source, env);
  html = html.replace(
    /<h([23]) id="([^"]+)">([\s\S]*?)<\/h\1>/g,
    (_m, tag: string, id: string, inner: string) =>
      '<h' + tag + ' id="' + id + '">' + inner +
      '<a class="heading-anchor" href="#' + id + '" aria-label="本标题链接" title="本标题链接">#</a></h' +
      tag + ">",
  );

  return { html, toc: env.toc ?? [] };
}
