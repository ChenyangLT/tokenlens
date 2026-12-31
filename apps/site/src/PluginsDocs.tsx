import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowUp,
  ArrowUpRight,
  BookOpen,
  Check,
  FileCode2,
  ListTree,
  Puzzle,
  Search,
  X,
} from "lucide-react";
import rawDocs from "../../../docs/PLUGINS.md?raw";
import { renderPluginDocs } from "./markdown";
import {
  DOCS_GITHUB_URL,
  EXAMPLES_URL,
  Footer,
  Header,
  homeHref,
  REPO_URL,
  VERSION,
} from "./shared";

const docStats = (() => {
  const chapters = (rawDocs.match(/^##\s+/gm) ?? []).length;
  const lines = rawDocs.split(/\r?\n/).length;
  return { chapters, lines };
})();

function PluginsDocs() {
  const { html, toc } = useMemo(() => renderPluginDocs(rawDocs), []);
  const articleRef = useRef<HTMLElement>(null);
  const [query, setQuery] = useState("");
  const [activeId, setActiveId] = useState(toc[0]?.id ?? "");
  const [progress, setProgress] = useState(0);
  const [showTop, setShowTop] = useState(false);
  const [tocOpen, setTocOpen] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const filteredToc = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return toc;
    return toc.filter((item) => item.text.toLowerCase().includes(q));
  }, [query, toc]);

  useEffect(() => {
    const onScroll = () => {
      const doc = document.documentElement;
      const max = doc.scrollHeight - window.innerHeight;
      setProgress(max > 0 ? Math.min(100, Math.max(0, (window.scrollY / max) * 100)) : 0);
      setShowTop(window.scrollY > 640);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, []);

  useEffect(() => {
    const root = articleRef.current;
    if (!root) return;
    const headings = Array.from(root.querySelectorAll("h2[id], h3[id]")) as HTMLElement[];
    if (!headings.length) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const offset = 140;
      let current = headings[0];
      for (const h of headings) {
        if (h.getBoundingClientRect().top - offset <= 0) current = h;
        else break;
      }
      setActiveId(current.id);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [html]);

  useEffect(() => {
    const root = articleRef.current;
    if (!root) return;
    const onClick = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      const button = target?.closest(".code-copy") as HTMLButtonElement | null;
      if (!button) return;
      const block = button.closest(".code-block");
      const code = block?.querySelector("pre code")?.textContent ?? "";
      const done = () => {
        setCopiedId(code);
        button.classList.add("is-copied");
        button.textContent = "已复制";
        window.setTimeout(() => {
          button.classList.remove("is-copied");
          button.textContent = "复制";
        }, 1600);
      };
      if (navigator.clipboard?.writeText) {
        navigator.clipboard.writeText(code).then(done).catch(() => undefined);
      } else {
        const area = document.createElement("textarea");
        area.value = code;
        document.body.appendChild(area);
        area.select();
        try {
          document.execCommand("copy");
          done();
        } catch {
          /* ignore */
        }
        document.body.removeChild(area);
      }
      window.setTimeout(() => setCopiedId(null), 1600);
    };
    const onAnchor = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      const link = target?.closest("a[href^='#']") as HTMLAnchorElement | null;
      if (!link) return;
      event.preventDefault();
      const id = decodeURIComponent(link.getAttribute("href")!.slice(1));
      const el = document.getElementById(id);
      if (!el) return;
      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      el.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
      history.replaceState(null, "", "#" + id);
      setActiveId(id);
      setTocOpen(false);
    };
    root.addEventListener("click", onClick);
    root.addEventListener("click", onAnchor);
    return () => {
      root.removeEventListener("click", onClick);
      root.removeEventListener("click", onAnchor);
    };
  }, []);

  useEffect(() => {
    if (!copiedId) return;
    const timer = window.setTimeout(() => setCopiedId(null), 1500);
    return () => window.clearTimeout(timer);
  }, [copiedId]);

  return (
    <div className="site docs-site">
      <Header active="docs" />
      <div className="doc-progress" aria-hidden="true">
        <span style={{ width: progress + "%" }} />
      </div>

      <main className="doc-main">
        <section className="doc-hero">
          <div className="container">
            <div className="doc-hero-inner">
              <div className="doc-hero-copy">
                <a className="doc-crumb" href={homeHref("#plugins")}>
                  <ArrowLeft size={14} /> 返回官网
                </a>
                <div className="doc-title-row">
                  <span className="doc-icon">
                    <Puzzle size={22} />
                  </span>
                  <span className="eyebrow">PLUGIN DEVELOPMENT GUIDE</span>
                </div>
                <h1>插件开发文档</h1>
                <p>
                  用一小段标准 ESM JavaScript，为余量 TokenLens 添加卡片背景、平台状态源与自定义 AI 服务商。
                  无需重新编译应用，改完在设置里重新加载即可。
                </p>
                <div className="doc-badges">
                  <span>
                    <FileCode2 size={14} /> 纯 ESM JavaScript
                  </span>
                  <span>
                    <ListTree size={14} /> {docStats.chapters} 个章节
                  </span>
                  <span>
                    <Check size={14} /> 适配 v{VERSION}
                  </span>
                </div>
              </div>
              <div className="doc-hero-links">
                <a className="doc-link-card" href={EXAMPLES_URL} target="_blank" rel="noreferrer">
                  <span className="dlc-icon">
                    <FileCode2 size={19} />
                  </span>
                  <div>
                    <strong>示例插件</strong>
                    <small>三个可直接运行的起点</small>
                  </div>
                  <ArrowUpRight size={16} />
                </a>
                <a className="doc-link-card" href={DOCS_GITHUB_URL} target="_blank" rel="noreferrer">
                  <span className="dlc-icon">
                    <BookOpen size={19} />
                  </span>
                  <div>
                    <strong>Markdown 原文档</strong>
                    <small>在 GitHub 上阅读或提交改进</small>
                  </div>
                  <ArrowUpRight size={16} />
                </a>
                <a className="doc-link-card" href={REPO_URL} target="_blank" rel="noreferrer">
                  <span className="dlc-icon">
                    <Puzzle size={19} />
                  </span>
                  <div>
                    <strong>TokenLens 仓库</strong>
                    <small>源码与 Issue 反馈</small>
                  </div>
                  <ArrowUpRight size={16} />
                </a>
              </div>
            </div>
          </div>
        </section>

        <div className="container doc-layout">
          <aside className={"doc-toc" + (tocOpen ? " is-open" : "")} aria-label="文档目录">
            <button
              className="toc-toggle"
              type="button"
              onClick={() => setTocOpen((v) => !v)}
              aria-expanded={tocOpen}
            >
              <ListTree size={16} />
              <span>本页目录</span>
              <em>{toc.length}</em>
              {tocOpen ? <X size={15} /> : null}
            </button>
            <div className="toc-body">
              <div className="toc-search">
                <Search size={15} />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="筛选章节…"
                  aria-label="筛选章节"
                />
                {query ? (
                  <button type="button" onClick={() => setQuery("")} aria-label="清空筛选">
                    <X size={13} />
                  </button>
                ) : null}
              </div>
              <nav className="toc-list">
                {filteredToc.map((item) => (
                  <a
                    key={item.id}
                    href={"#" + item.id}
                    className={
                      "toc-item toc-l" + item.level + (activeId === item.id ? " is-active" : "")
                    }
                    onClick={(e) => {
                      e.preventDefault();
                      const el = document.getElementById(item.id);
                      if (!el) return;
                      const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
                      el.scrollIntoView({ behavior: reduced ? "auto" : "smooth", block: "start" });
                      history.replaceState(null, "", "#" + item.id);
                      setActiveId(item.id);
                      setTocOpen(false);
                    }}
                  >
                    {item.text}
                  </a>
                ))}
                {!filteredToc.length ? (
                  <p className="toc-empty">没有匹配「{query}」的章节。</p>
                ) : null}
              </nav>
              <div className="toc-foot">
                <a href={homeHref("#download")}>
                  下载 TokenLens <ArrowUpRight size={13} />
                </a>
              </div>
            </div>
          </aside>

          <article className="doc-article" ref={articleRef}>
            <div className="md-content" dangerouslySetInnerHTML={{ __html: html }} />
            <div className="doc-end">
              <div>
                <strong>读完了，动手试试？</strong>
                <span>从示例插件开始，最快五分钟跑通第一个扩展。</span>
              </div>
              <a className="btn btn-dark btn-sm" href={EXAMPLES_URL} target="_blank" rel="noreferrer">
                查看示例插件 <ArrowUpRight size={15} />
              </a>
            </div>
          </article>
        </div>
      </main>

      {showTop ? (
        <button
          className="doc-top"
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
          aria-label="回到顶部"
          title="回到顶部"
        >
          <ArrowUp size={17} />
        </button>
      ) : null}

      <Footer />
    </div>
  );
}

export { PluginsDocs };
