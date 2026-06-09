const DATA = window.KB_DATA || {};
const WIKI = DATA.wiki_pages || { sections: [], pages: [] };
const pages = Array.isArray(WIKI.pages) ? WIKI.pages : [];
const sections = Array.isArray(WIKI.sections) ? WIKI.sections : [];
const pageById = new Map(pages.map((page) => [page.id, page]));
const searchInput = document.querySelector("#searchInput");
const sidebarNav = document.querySelector("#sidebarNav");
const article = document.querySelector("#article");

const quickLinks = [
  ["home", "首页"],
  ["00-reading-path", "推荐阅读路径"],
  ["00-glossary", "术语表"],
  ["06-data-sources", "资料来源说明"],
];

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function inlineFormat(text) {
  let out = escapeHtml(text);
  out = out.replace(/`([^`]+)`/g, '<code class="inline-code">$1</code>');
  out = out.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
  out = out.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_m, label, href) => {
    return `<a href="${escapeHtml(href)}">${label}</a>`;
  });
  return out;
}

function isTableStart(lines, index) {
  return lines[index]?.trim().startsWith("|") && lines[index + 1]?.includes("---");
}

function renderTable(lines, index) {
  const tableLines = [];
  let cursor = index;
  while (cursor < lines.length && lines[cursor].trim().startsWith("|")) {
    tableLines.push(lines[cursor].trim());
    cursor += 1;
  }
  const rows = tableLines
    .filter((line) => !/^\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?$/.test(line))
    .map((line) => line.replace(/^\|/, "").replace(/\|$/, "").split("|").map((cell) => cell.trim()));
  const head = rows.shift() || [];
  const header = head.map((cell) => `<th>${inlineFormat(cell)}</th>`).join("");
  const body = rows.map((row) => `<tr>${row.map((cell) => `<td>${inlineFormat(cell)}</td>`).join("")}</tr>`).join("");
  return [`<table><thead><tr>${header}</tr></thead><tbody>${body}</tbody></table>`, cursor];
}

function renderList(lines, index, ordered) {
  const tag = ordered ? "ol" : "ul";
  const items = [];
  let cursor = index;
  const pattern = ordered ? /^\s*\d+\.\s+/ : /^\s*[-*]\s+/;
  while (cursor < lines.length && pattern.test(lines[cursor])) {
    items.push(`<li>${inlineFormat(lines[cursor].replace(pattern, ""))}</li>`);
    cursor += 1;
  }
  return [`<${tag}>${items.join("")}</${tag}>`, cursor];
}

function renderMarkdown(markdown) {
  const lines = String(markdown || "").replace(/\r\n/g, "\n").split("\n");
  const chunks = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();
    if (!trimmed) { i += 1; continue; }
    if (isTableStart(lines, i)) {
      const [html, next] = renderTable(lines, i);
      chunks.push(html); i = next; continue;
    }
    if (/^###\s+/.test(trimmed)) { chunks.push(`<h3>${inlineFormat(trimmed.replace(/^###\s+/, ""))}</h3>`); i += 1; continue; }
    if (/^##\s+/.test(trimmed)) { chunks.push(`<h2>${inlineFormat(trimmed.replace(/^##\s+/, ""))}</h2>`); i += 1; continue; }
    if (/^#\s+/.test(trimmed)) { chunks.push(`<h2>${inlineFormat(trimmed.replace(/^#\s+/, ""))}</h2>`); i += 1; continue; }
    if (/^>\s+/.test(trimmed)) { chunks.push(`<blockquote>${inlineFormat(trimmed.replace(/^>\s+/, ""))}</blockquote>`); i += 1; continue; }
    if (/^\s*[-*]\s+/.test(line)) {
      const [html, next] = renderList(lines, i, false);
      chunks.push(html); i = next; continue;
    }
    if (/^\s*\d+\.\s+/.test(line)) {
      const [html, next] = renderList(lines, i, true);
      chunks.push(html); i = next; continue;
    }
    const paragraph = [trimmed];
    i += 1;
    while (i < lines.length) {
      const next = lines[i].trim();
      if (!next || /^#{1,3}\s+/.test(next) || /^>\s+/.test(next) || /^\s*[-*]\s+/.test(lines[i]) || /^\s*\d+\.\s+/.test(lines[i]) || isTableStart(lines, i)) break;
      paragraph.push(next);
      i += 1;
    }
    chunks.push(`<p>${inlineFormat(paragraph.join(" "))}</p>`);
  }
  return chunks.join("\n");
}

function sectionLabelFor(pageId) {
  const section = sections.find((item) => item.pages?.includes(pageId));
  return section?.label || "商业航天知识库";
}

function activeId() {
  const id = decodeURIComponent(location.hash.replace(/^#/, ""));
  return pageById.has(id) ? id : "home";
}

function renderSidebar() {
  const current = activeId();
  const query = (searchInput?.value || "").trim().toLowerCase();
  if (query) {
    const results = pages.filter((page) => {
      const haystack = [page.title, page.one_liner, page.body, ...(page.tags || [])].join(" ").toLowerCase();
      return haystack.includes(query);
    });
    sidebarNav.innerHTML = `
      <div class="search-results">
        <div class="search-summary">找到 ${results.length} 个章节</div>
        ${results.map((page) => `
          <a class="result-link ${page.id === current ? "active" : ""}" href="#${encodeURIComponent(page.id)}">
            ${escapeHtml(page.title)}
            <span class="result-section">${escapeHtml(sectionLabelFor(page.id))}</span>
          </a>
        `).join("") || '<div class="search-summary">换一个关键词试试，比如“朱雀”“可重复使用”“政策”“收入”。</div>'}
      </div>`;
    return;
  }

  const quick = `<div class="quick-links">${quickLinks.map(([id, label]) => `
    <a class="quick-link ${id === current ? "active" : ""}" href="#${encodeURIComponent(id)}">${escapeHtml(label)}</a>
  `).join("")}</div>`;

  const tree = sections.map((section) => {
    const pageLinks = (section.pages || []).map((pageId) => {
      const page = pageById.get(pageId);
      if (!page || pageId === "home") return "";
      return `<a class="nav-page ${pageId === current ? "active" : ""}" href="#${encodeURIComponent(pageId)}">${escapeHtml(page.title)}</a>`;
    }).join("");
    if (!pageLinks.trim() && section.id === "home") return "";
    return `<section class="nav-section"><div class="nav-section-title">${escapeHtml(section.label)}</div>${pageLinks}</section>`;
  }).join("");

  sidebarNav.innerHTML = quick + tree;
}

function renderArticle() {
  const id = activeId();
  const page = pageById.get(id) || pageById.get("home");
  if (!page) {
    article.innerHTML = '<div class="empty-state">知识库数据尚未导出，请先运行导出脚本。</div>';
    return;
  }
  document.title = `${page.title} - 商业航天知识库`;
  article.innerHTML = `
    <header class="article-header">
      <div class="breadcrumb">${escapeHtml(sectionLabelFor(page.id))}</div>
      <h1>${escapeHtml(page.title)}</h1>
      ${page.one_liner ? `<p class="one-liner">${escapeHtml(page.one_liner)}</p>` : ""}
    </header>
    ${renderMarkdown(page.body)}
    <footer class="page-footer">本页为本地整理知识，不需要跳转外部链接即可阅读；原始资料与招股书提取内容保留在资料来源章节和数据库中。</footer>
  `;
  renderSidebar();
}

window.addEventListener("hashchange", renderArticle);
searchInput?.addEventListener("input", renderSidebar);
renderSidebar();
renderArticle();
