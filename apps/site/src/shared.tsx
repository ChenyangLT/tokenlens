import { useEffect, useState } from "react";
import { ArrowUpRight, Github, Menu, Moon, Sun, X, Download } from "lucide-react";

export const REPO_URL = "https://github.com/ChenyangLT/tokenlens";
export const RELEASES_URL = REPO_URL + "/releases";
export const RELEASE_URL = REPO_URL + "/releases/tag/v0.3.0";
export const EXAMPLES_URL = REPO_URL + "/tree/main/examples/plugins";
export const DOCS_GITHUB_URL = REPO_URL + "/blob/main/docs/PLUGINS.md";
export const ISSUES_URL = REPO_URL + "/issues";
export const VERSION = "0.3.0";

export const DOWNLOAD = {
  setup: RELEASES_URL + "/download/v0.3.0/TokenLens-Setup-0.3.0-x64.exe",
  portable: RELEASES_URL + "/download/v0.3.0/TokenLens-Portable-0.3.0-x64.exe",
  android: RELEASES_URL + "/download/v0.3.0/TokenLens-0.3.0-android.apk",
};

export const baseUrl = () => import.meta.env.BASE_URL || "/";

export function asset(path: string) {
  return baseUrl() + path.replace(/^\//, "");
}

export function homeHref(hash = "") {
  return baseUrl() + hash;
}

export function docsHref() {
  return baseUrl() + "plugins/";
}

export function useTheme() {
  const [theme, setTheme] = useState<"light" | "dark">(
    () => (document.documentElement.dataset.theme === "dark" ? "dark" : "light"),
  );
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem("tokenlens.site.theme", theme);
    } catch {
      /* ignore */
    }
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", theme === "dark" ? "#11110D" : "#F4F1EA");
  }, [theme]);
  return {
    theme,
    toggle: () => setTheme((t) => (t === "dark" ? "light" : "dark")),
  };
}

export function BrandMark({ size = 36 }: { size?: number }) {
  return <img src={asset("favicon.svg")} width={size} height={size} alt="" className="brand-mark" />;
}

export function Header({ active }: { active: "home" | "docs" }) {
  const { theme, toggle } = useTheme();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  const nav = [
    { label: "功能", href: homeHref("#features"), key: "features" },
    { label: "桌面与手机", href: homeHref("#platforms"), key: "platforms" },
    { label: "插件", href: homeHref("#plugins"), key: "plugins" },
    { label: "下载", href: homeHref("#download"), key: "download" },
  ];

  return (
    <header className={"site-head" + (scrolled ? " is-scrolled" : "")}>
      <div className="container site-head-inner">
        <a className="brand" href={homeHref()} aria-label="余量 TokenLens 首页" onClick={() => setOpen(false)}>
          <BrandMark size={34} />
          <span className="brand-text">
            <strong>余量</strong>
            <em>TokenLens</em>
          </span>
        </a>

        <nav className={"site-nav" + (open ? " is-open" : "")} aria-label="主导航">
          {nav.map((item) => (
            <a key={item.key} href={item.href} onClick={() => setOpen(false)}>
              {item.label}
            </a>
          ))}
          <a
            className={"nav-docs" + (active === "docs" ? " is-active" : "")}
            href={docsHref()}
            onClick={() => setOpen(false)}
          >
            插件文档 <ArrowUpRight size={14} />
          </a>
        </nav>

        <div className="head-actions">
          <button className="icon-btn" type="button" onClick={toggle} aria-label={theme === "dark" ? "切换到浅色模式" : "切换到深色模式"} title={theme === "dark" ? "切换到浅色模式" : "切换到深色模式"}>
            {theme === "dark" ? <Sun size={17} /> : <Moon size={17} />}
          </button>
          <a className="icon-btn head-github" href={REPO_URL} target="_blank" rel="noreferrer" aria-label="GitHub 仓库" title="GitHub 仓库">
            <Github size={17} />
          </a>
          <a className="head-cta" href={homeHref("#download")}>
            <Download size={15} /> 免费下载
          </a>
          <button
            className="icon-btn menu-btn"
            type="button"
            onClick={() => setOpen((v) => !v)}
            aria-label={open ? "关闭菜单" : "打开菜单"}
            aria-expanded={open}
          >
            {open ? <X size={18} /> : <Menu size={18} />}
          </button>
        </div>
      </div>
    </header>
  );
}

export function Footer() {
  return (
    <footer className="site-foot">
      <div className="container site-foot-grid">
        <div className="foot-brand">
          <div className="foot-brand-line">
            <BrandMark size={38} />
            <div>
              <strong>余量 TokenLens</strong>
              <span>把 AI 账单装进一个小面板。</span>
            </div>
          </div>
          <p>本地优先的 AI 余额、Token 套餐与订阅看板。开源、免费，无需注册账号。</p>
        </div>
        <div className="foot-col">
          <h4>产品</h4>
          <a href={homeHref("#features")}>功能特性</a>
          <a href={homeHref("#platforms")}>桌面与手机</a>
          <a href={homeHref("#download")}>下载安装</a>
          <a href={RELEASES_URL} target="_blank" rel="noreferrer">更新日志</a>
        </div>
        <div className="foot-col">
          <h4>开发者</h4>
          <a href={docsHref()}>插件开发文档</a>
          <a href={EXAMPLES_URL} target="_blank" rel="noreferrer">示例插件</a>
          <a href={REPO_URL} target="_blank" rel="noreferrer">GitHub 仓库</a>
          <a href={REPO_URL + "/blob/main/LICENSE"} target="_blank" rel="noreferrer">MIT 许可证</a>
        </div>
        <div className="foot-col">
          <h4>支持</h4>
          <a href={ISSUES_URL} target="_blank" rel="noreferrer">问题反馈</a>
          <a href={REPO_URL + "/blob/main/README.md"} target="_blank" rel="noreferrer">使用说明</a>
          <a href={REPO_URL + "/blob/main/docs/PLUGINS.md"} target="_blank" rel="noreferrer">Markdown 原文档</a>
        </div>
      </div>
      <div className="container site-foot-bottom">
        <span>© 2027 余量 TokenLens · ChenyangLT</span>
        <span className="foot-meta">v{VERSION} · Windows / Android / Web · MIT</span>
      </div>
    </footer>
  );
}
