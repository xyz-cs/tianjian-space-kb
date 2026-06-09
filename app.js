const DATA = window.KB_DATA || {};
const WIKI = DATA.wiki_pages || { sections: [], pages: [] };
const pages = Array.isArray(WIKI.pages) ? WIKI.pages : [];
const sections = Array.isArray(WIKI.sections) ? WIKI.sections : [];
const pageById = new Map(pages.map((page) => [page.id, page]));
const searchInput = document.querySelector("#searchInput");
const sidebarNav = document.querySelector("#sidebarNav");
const article = document.querySelector("#article");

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
  out = out.replace(/\[([^\]]+)\]\(([^)]+)\)/g, (_m, label, href) => `<a href="${escapeHtml(href)}">${label}</a>`);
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
    if (isTableStart(lines, i)) { const [html, next] = renderTable(lines, i); chunks.push(html); i = next; continue; }
    if (/^###\s+/.test(trimmed)) { chunks.push(`<h4>${inlineFormat(trimmed.replace(/^###\s+/, ""))}</h4>`); i += 1; continue; }
    if (/^##\s+/.test(trimmed)) { chunks.push(`<h3>${inlineFormat(trimmed.replace(/^##\s+/, ""))}</h3>`); i += 1; continue; }
    if (/^#\s+/.test(trimmed)) { chunks.push(`<h3>${inlineFormat(trimmed.replace(/^#\s+/, ""))}</h3>`); i += 1; continue; }
    if (/^>\s+/.test(trimmed)) { chunks.push(`<blockquote>${inlineFormat(trimmed.replace(/^>\s+/, ""))}</blockquote>`); i += 1; continue; }
    if (/^\s*[-*]\s+/.test(line)) { const [html, next] = renderList(lines, i, false); chunks.push(html); i = next; continue; }
    if (/^\s*\d+\.\s+/.test(line)) { const [html, next] = renderList(lines, i, true); chunks.push(html); i = next; continue; }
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

const visuals = {
  "30-satellite-internet-product-layers": {
    title: "卫星互联网产品栈",
    type: "stack",
    items: [
      ["空间段", "卫星容量、波束、星间链路"],
      ["地面段", "网关站、网络运营中心、云接入"],
      ["终端", "相控阵、功耗、价格、安装"],
      ["网络服务", "套餐、QoS、漫游、客服"],
      ["行业集成", "海事、航空、应急、能源"],
    ],
  },
  "31-launch-market-dashboard": {
    title: "发射需求分层",
    type: "orbit",
    items: ["拼车", "专属小火箭", "中大型主力", "战略自主", "深空高能"],
  },
  "31-propellant-route-comparison": {
    title: "推进剂路线取舍",
    type: "matrix",
    headers: ["路线", "强项", "代价"],
    rows: [
      ["煤油", "密度高", "复用积碳"],
      ["甲烷", "较清洁", "体系成熟度"],
      ["氢氧", "高比冲", "深冷复杂"],
      ["固体", "响应快", "控制弱"],
    ],
  },
  "31-reusability-economics-ledger": {
    title: "复用经济账闭环",
    type: "loop",
    items: ["回收", "检测", "翻修", "复飞", "摊薄成本"],
  },
  "28-clps-commercial-lunar-services": {
    title: "CLPS 服务采购链",
    type: "flow",
    items: ["载荷需求", "商业供应商", "发射集成", "月球着陆", "数据交付"],
  },
  "28-isam-capability-map": {
    title: "ISAM 能力树",
    type: "tree",
    root: "ISAM",
    items: [
      ["服务", "加注、维修、升级"],
      ["组装", "大型结构、模块拼接"],
      ["制造", "在轨打印、按需成形"],
      ["处置", "检查、拖曳、离轨"],
    ],
  },
  "28-ground-segment-cybersecurity": {
    title: "地面段攻击面",
    type: "hub",
    center: "任务控制",
    items: ["测控站", "网关站", "客户门户", "供应商远程", "密钥系统", "云平台"],
  },
  "30-direct-to-device-operator-playbook": {
    title: "手机直连卫星商业链",
    type: "flow",
    items: ["普通手机", "运营商网络", "卫星链路", "应急消息", "账单客服"],
  },
  "30-application-from-demo-to-procurement": {
    title: "应用收入转化漏斗",
    type: "funnel",
    items: ["演示", "试点", "预算", "采购", "接入", "验收", "复购"],
  },
  "29-tracss-space-traffic-desk": {
    title: "空间交通处置闭环",
    type: "loop",
    items: ["星历", "预警", "决策", "机动", "复盘"],
  },
  "31-payload-user-guide-what-to-read": {
    title: "星箭接口关键检查点",
    type: "radar",
    items: ["机械", "电气", "环境", "安全", "交付", "轨道"],
  },
  "32-spacecraft-bus-map": {
    title: "卫星平台剖面",
    type: "hub",
    center: "载荷",
    items: ["电源", "热控", "姿控", "星务", "通信", "推进"],
  },
  "32-ait-environmental-test-flow": {
    title: "AIT 到发射放行",
    type: "flow",
    items: ["单机验收", "平台集成", "载荷联调", "环境试验", "系统测试", "发射场"],
  },
  "32-space-environment-risk-ledger": {
    title: "空间环境风险源",
    type: "radar",
    items: ["辐射", "充电", "热循环", "原子氧", "碎片", "放气"],
  },
  "32-communications-payload-chain": {
    title: "通信载荷链",
    type: "flow",
    items: ["频率", "天线", "处理载荷", "功放", "网关", "终端"],
  },
  "32-power-subsystem-economics": {
    title: "卫星电源路径",
    type: "flow",
    items: ["太阳阵", "电源调节", "电池", "负载分配", "载荷开机"],
  },
  "32-thermal-control-design": {
    title: "热控闭环",
    type: "loop",
    items: ["吸热", "传热", "隔热", "散热", "控温"],
  },
  "32-adcs-pointing-accuracy": {
    title: "姿态控制链",
    type: "flow",
    items: ["感知姿态", "计算目标", "执行转动", "稳定指向", "完成任务"],
  },
  "32-remote-sensing-payload-trade": {
    title: "遥感载荷谱系",
    type: "radar",
    items: ["光学", "多光谱", "高光谱", "SAR", "红外", "气象"],
  },
  "29-space-insurance-lifecycle": {
    title: "航天保险生命周期",
    type: "flow",
    items: ["制造", "运输", "发射台", "发射", "入轨测试", "在轨运营"],
  },
  "30-eo-gnss-market-segments": {
    title: "EO/GNSS 应用拼图",
    type: "hub",
    center: "时空数据",
    items: ["农业", "基建", "气候", "低空", "消费", "保险"],
  },
  "31-rocket-test-matrix": {
    title: "火箭试验递进",
    type: "flow",
    items: ["单机", "系统", "分离", "软件", "全箭", "湿彩排"],
  },
  "29-disaster-response-satellite-workflow": {
    title: "灾害遥感工作流",
    type: "flow",
    items: ["灾前底图", "灾中成像", "快速解译", "指挥分发", "灾后评估"],
  },
};

function renderVisual(page) {
  const visual = visuals[page.id];
  if (!visual) return "";
  const title = escapeHtml(visual.title);
  if (visual.type === "stack") {
    return `<figure class="kb-visual stack-visual"><figcaption>${title}</figcaption>${visual.items.map(([label, detail]) => `<div class="stack-row"><strong>${escapeHtml(label)}</strong><span>${escapeHtml(detail)}</span></div>`).join("")}</figure>`;
  }
  if (visual.type === "flow") {
    return `<figure class="kb-visual flow-visual"><figcaption>${title}</figcaption><div class="flow-line">${visual.items.map((item) => `<span>${escapeHtml(item)}</span>`).join("")}</div></figure>`;
  }
  if (visual.type === "loop") {
    return `<figure class="kb-visual loop-visual"><figcaption>${title}</figcaption><div class="loop-ring">${visual.items.map((item, index) => `<span style="--i:${index};--n:${visual.items.length}">${escapeHtml(item)}</span>`).join("")}</div></figure>`;
  }
  if (visual.type === "matrix") {
    return `<figure class="kb-visual matrix-visual"><figcaption>${title}</figcaption><table><thead><tr>${visual.headers.map((head) => `<th>${escapeHtml(head)}</th>`).join("")}</tr></thead><tbody>${visual.rows.map((row) => `<tr>${row.map((cell) => `<td>${escapeHtml(cell)}</td>`).join("")}</tr>`).join("")}</tbody></table></figure>`;
  }
  if (visual.type === "tree") {
    return `<figure class="kb-visual tree-visual"><figcaption>${title}</figcaption><div class="tree-root">${escapeHtml(visual.root || "")}</div><div class="tree-branches">${visual.items.map(([label, detail]) => `<div><strong>${escapeHtml(label)}</strong><span>${escapeHtml(detail)}</span></div>`).join("")}</div></figure>`;
  }
  if (visual.type === "hub") {
    return `<figure class="kb-visual hub-visual"><figcaption>${title}</figcaption><div class="hub-core">${escapeHtml(visual.center)}</div><div class="hub-spokes">${visual.items.map((item) => `<span>${escapeHtml(item)}</span>`).join("")}</div></figure>`;
  }
  if (visual.type === "funnel") {
    return `<figure class="kb-visual funnel-visual"><figcaption>${title}</figcaption>${visual.items.map((item, index) => `<div style="--w:${100 - index * 8}%">${escapeHtml(item)}</div>`).join("")}</figure>`;
  }
  if (visual.type === "orbit") {
    return `<figure class="kb-visual orbit-visual"><figcaption>${title}</figcaption><svg viewBox="0 0 720 260" role="img" aria-label="${title}"><circle cx="110" cy="130" r="44" class="planet"/><path d="M110 130 C210 15 420 15 610 130 C420 245 210 245 110 130Z" class="orbit-line"/><path d="M110 130 C240 65 430 65 610 130 C430 195 240 195 110 130Z" class="orbit-line thin"/><g>${visual.items.map((item, index) => `<text x="${170 + index * 105}" y="${index % 2 ? 176 : 86}">${escapeHtml(item)}</text>`).join("")}</g></svg></figure>`;
  }
  if (visual.type === "radar") {
    return `<figure class="kb-visual radar-visual"><figcaption>${title}</figcaption><div class="radar-grid">${visual.items.map((item) => `<span>${escapeHtml(item)}</span>`).join("")}</div></figure>`;
  }
  return "";
}

function sectionPages(section) {
  return (section.pages || []).map((id) => pageById.get(id)).filter(Boolean);
}

function topSections() {
  return sections.filter((section) => sectionPages(section).length > 0);
}

const navGroups = [
  { label: "入门与总览", range: [0, 3] },
  { label: "产业链与商业模式", range: [4, 9] },
  { label: "政策、许可与合规", range: [10, 15] },
  { label: "公司、型号与证据", range: [16, 24] },
  { label: "运营、市场与应用", range: [25, 30] },
  { label: "深空、制造与质量", range: [31, 99] },
];

function sectionNumber(section) {
  const match = String(section.label || section.id || "").match(/^(\d+)/);
  return match ? Number(match[1]) : 999;
}

function groupedSections() {
  const grouped = navGroups.map((group) => ({ ...group, sections: [] }));
  for (const section of topSections()) {
    const number = sectionNumber(section);
    const target = grouped.find((group) => number >= group.range[0] && number <= group.range[1]) || grouped[grouped.length - 1];
    target.sections.push(section);
  }
  return grouped.filter((group) => group.sections.length > 0);
}

function isActiveHash(id) {
  const current = decodeURIComponent((window.location.hash || "").replace(/^#/, ""));
  return current === id;
}

function shortLabel(text, fallback = "") {
  return String(text || fallback).replace(/^\d+\s*/, "").replace(/^.*?：/, "").trim();
}

function pagePlainText(page) {
  return [page.title, page.one_liner, page.body, ...(page.tags || [])].join(" ");
}

function scrollToHash() {
  const id = decodeURIComponent(location.hash.replace(/^#/, ""));
  if (!id) return;
  const el = document.getElementById(id);
  if (el) el.scrollIntoView({ block: "start" });
}

function renderSidebar() {
  const query = (searchInput?.value || "").trim().toLowerCase();
  if (query) {
    const results = pages.filter((page) => pagePlainText(page).toLowerCase().includes(query)).slice(0, 80);
    sidebarNav.innerHTML = `
      <div class="search-results">
        <div class="search-summary">找到 ${results.length} 个位置</div>
        ${results.map((page) => `
          <a class="result-link" href="#${encodeURIComponent(page.id)}">
            ${escapeHtml(page.title)}
            <span class="result-section">${escapeHtml(page.one_liner || "")}</span>
          </a>
        `).join("") || '<div class="search-summary">换一个关键词试试，比如“朱雀三号”“频轨”“遥感许可”“保险”。</div>'}
      </div>`;
    return;
  }

  const quick = `
    <div class="quick-links">
      <a class="quick-link" href="#top">总览</a>
      <a class="quick-link" href="#chapter-index">章节索引</a>
      <a class="quick-link" href="#home">阅读说明</a>
      <a class="quick-link" href="#06-data-sources">资料来源</a>
      <button class="nav-toggle" type="button" data-nav-action="open">全部展开</button>
      <button class="nav-toggle" type="button" data-nav-action="close">全部折叠</button>
    </div>`;
  const tree = groupedSections().map((group, index) => `
    <details class="nav-group" ${index < 2 || group.sections.some((section) => isActiveHash(section.id) || sectionPages(section).some((page) => isActiveHash(page.id))) ? "open" : ""}>
      <summary class="nav-group-title">
        <span>${escapeHtml(group.label)}</span>
        <small>${group.sections.reduce((sum, section) => sum + sectionPages(section).length, 0)}</small>
      </summary>
      ${group.sections.map((section, sectionIndex) => {
        const pagesInSection = sectionPages(section);
        const open = index === 0 || isActiveHash(section.id) || pagesInSection.some((page) => isActiveHash(page.id));
        return `
          <details class="nav-section" ${open ? "open" : ""}>
            <summary>
              <a class="nav-section-title ${isActiveHash(section.id) ? "active" : ""}" href="#${encodeURIComponent(section.id)}">
                <span>${escapeHtml(section.label)}</span>
                <small>${pagesInSection.length}</small>
              </a>
            </summary>
            <div class="nav-pages">
              ${pagesInSection.map((page) => `
                <a class="nav-page ${isActiveHash(page.id) ? "active" : ""}" href="#${encodeURIComponent(page.id)}">
                  ${escapeHtml(shortLabel(page.title, page.id))}
                </a>
              `).join("")}
            </div>
          </details>
        `;
      }).join("")}
    </details>
  `).join("");
  sidebarNav.innerHTML = quick + tree;
}

sidebarNav?.addEventListener("click", (event) => {
  const button = event.target.closest("[data-nav-action]");
  if (!button) return;
  const open = button.dataset.navAction === "open";
  sidebarNav.querySelectorAll("details.nav-group, details.nav-section").forEach((detail) => {
    detail.open = open;
  });
});

function renderChapterIndex() {
  const rows = topSections().map((section) => {
    const first = sectionPages(section)[0];
    return `<tr><td><a href="#${escapeHtml(section.id)}">${escapeHtml(section.label)}</a></td><td>${sectionPages(section).length}</td><td>${escapeHtml(first?.title || "")}</td></tr>`;
  }).join("");
  return `<section id="chapter-index" class="kb-index"><h2>章节索引</h2><table><thead><tr><th>章节</th><th>条目数</th><th>起始主题</th></tr></thead><tbody>${rows}</tbody></table></section>`;
}

function renderPageBlock(page, ordinal) {
  return `
    <section id="${escapeHtml(page.id)}" class="article-section">
      <div class="section-kicker">${String(ordinal).padStart(3, "0")}</div>
      <h2>${escapeHtml(page.title)}</h2>
      ${page.one_liner ? `<p class="one-liner section-summary">${escapeHtml(page.one_liner)}</p>` : ""}
      ${renderVisual(page)}
      ${renderMarkdown(page.body)}
    </section>
  `;
}

function renderLongArticle() {
  document.title = "天箭航天 - 商业航天知识库";
  let ordinal = 1;
  const chapters = topSections().map((section) => {
    const blocks = sectionPages(section).map((page) => renderPageBlock(page, ordinal++)).join("\n");
    return `
      <section id="${escapeHtml(section.id)}" class="chapter-band">
        <div class="chapter-label">${escapeHtml(section.label)}</div>
        ${blocks}
      </section>
    `;
  }).join("\n");
  article.innerHTML = `
    <header id="top" class="article-header single-header">
      <div class="breadcrumb">单页长卷知识库</div>
      <h1>天箭航天商业航天知识库</h1>
      <p class="one-liner">这是一整本可连续阅读的商业航天手册。左侧目录只负责定位，正文从上到下串联为一页，避免把共性内容拆成重复页面。</p>
    </header>
    ${renderChapterIndex()}
    ${chapters}
    <footer class="page-footer">本知识库以本地整理为主，持续按“权威来源、事实抽取、差异化写法、去重校验”的方式更新。</footer>
  `;
  renderSidebar();
  requestAnimationFrame(scrollToHash);
}

window.addEventListener("hashchange", () => {
  renderSidebar();
  scrollToHash();
});
searchInput?.addEventListener("input", renderSidebar);
renderLongArticle();
