import type { Family } from "./types";

export const LOCALES = ["cn", "en"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "cn";

export function isLocale(value: string | undefined): value is Locale {
  return value === "cn" || value === "en";
}

/** `localeHref("en", "windows/ubuntu")` → `/en/windows/ubuntu`（无尾斜杠） */
export function localeHref(locale: Locale, path = ""): string {
  const clean = path.replace(/^\/+|\/+$/g, "");
  // 中文首页直接落在根路径 /，不再经过 /cn
  if (!clean) return locale === "cn" ? "/" : "/en";
  return `/${locale}/${clean}`;
}

export function otherLocale(locale: Locale): Locale {
  return locale === "cn" ? "en" : "cn";
}

export const htmlLang: Record<Locale, string> = { cn: "zh-CN", en: "en" };
export const openGraphLocale: Record<Locale, string> = { cn: "zh_CN", en: "en_US" };

const cn = {
  nav: { home: "首页", changelog: "更新日志", faq: "常见问题", menu: "打开菜单", close: "收起菜单" },
  langSwitch: "English",
  langButton: "切换语言",
  hero: {
    docLabel: "ISO 文档",
    lines: ["下载系统镜像", "不必逐家翻找官网", "按系统与版本筛选", "直接获取下载链接"],
    sub1: "需要重装系统，",
    sub2: "或更换 Linux 发行版？",
    cta: "开始筛选",
    count: (n: number) => `已收录 ${n} 个镜像版本`,
    chips: "热门直达",
  },
  flow: {
    step1: "系统类别",
    step2: "操作系统",
    step3: "版本",
    step4: "下载",
    hint1: "按类别选择需要的系统",
    ghost2: "选择上方类别后展开全部系统",
    hint2: (n: number) => `${n} 个系统`,
    hint3: (n: number) => `${n} 个版本`,
    hint4: "先核对校验码，再选择来源",
    productsCount: (n: number) => `${n} 个产品`,
    supported: "受支持",
    discontinued: "已停止支持",
    latest: "最新",
    emptyGroup: "这一组暂无版本，切换到另一边查看。",
    variantCount: (n: number) => `${n} 个镜像`,
    stepBuild: "版本构建",
    stepEdition: "版本类型",
    stepMedia: "镜像类型",
    stepLanguage: "语言",
    stepArch: "系统架构",
    hintAttr: (n: number) => `${n} 个可选`,
    hintDownload: "先核对校验码与大小，再挑一个来源",
    service: "服务",
    server: "Server",
    mirror: "镜像站",
    pansite: "网盘",
    download: "下载",
    recommended: "推荐",
    changeVersion: "换一个版本",
    restart: "重新开始",
    downloadLink: "下载链接",
    open: "打开",
    copyLink: "复制链接",
    dead: "不可访问",
    signin: "需登录",
    accessCode: (code: string) => `提取码 ${code}`,
  },
  release: {
    filename: "文件名",
    category: "系统类别",
    operatingSystem: "操作系统",
    copyName: "复制文件名",
    copied: "已复制",
    sha: "SHA-256",
    sha512: "SHA-512",
    shaMissing: "未收录 · 待补充",
    shaOk: "官方校验码已收录",
    copySha: "复制校验码",
    build: "构建版本",
    size: "大小",
    version: "版本",
    channel: "版本通道",
    edition: "版本类型",
    language: "语言",
    arch: "架构",
    releaseDate: "发布日期",
    eol: "支持终止",
    supportUntil: "支持至",
    eolUnknown: "以官方公告为准",
    notes: "安装说明",
    freeSources: (n: number) => `直接下载 · ${n} 个来源`,
    memberSources: (n: number) => `需登录网盘 · ${n} 个来源`,
    officialPage: "厂商官方页面",
    statusPage: "巡检状态",
    verifyTitle: "下载后先校验",
    verifyDesc: "在命令行执行下面任意一条命令，输出与上方校验码完全一致，即说明文件未被改动。",
    otherVersions: (name: string) => `${name} 的其他版本`,
    usable: (n: number) => `${n} 个链接可访问`,
    statusNote:
      "状态由每周巡检脚本自动写入：可访问指最近一次请求返回 HTTP 200；待巡检指尚未探测或服务端无法判定；不可访问指返回 404、410 或页面出现失效提示。该结果只说明链接能打开，不代表分享内容一定仍在。",
    statusNoteTitle: "状态说明：可访问 / 待巡检 / 不可访问",
    shaHintYes: "含官方校验码",
    shaHintNo: "校验码待补充，下载后请自行核对",
    breadcrumb: "镜像详情",
  },
  browse: { leading: "个产品", otherFamilies: "其他分类", tip: "点产品进入版本列表，或回首页分步挑选。" },
  product: {
    supportedGroup: (n: number) => `受支持 · ${n}`,
    stoppedGroup: (n: number) => `已停止支持 · ${n}`,
    otherProducts: (name: string) => `${name} 下的其他产品`,
    officialPage: "厂商官方页面",
    cadence: "版本策略",
    count: (n: number) => `${n} 个版本`,
  },
  status: {
    title: "巡检状态",
    lead: (active: number, unchecked: number, dead: number) => `${active} 条可访问 · ${unchecked} 条待巡检 · ${dead} 条不可访问`,
    checked: (date: string) => `最近一次巡检 ${date}`,
    waiting: "等待首轮巡检",
    stats: ["可访问", "待巡检", "不可访问", "链接总数"],
    byProvider: "按下载源统计",
    mirrorNote: "登记但尚未核对到具体 ISO 直链的镜像站显示为 0；未核实前不会补写猜测链接。",
    table: ["来源", "可访问", "待巡检", "不可访问", "最后探测"],
    deadTitle: (n: number) => `不可访问的链接 · ${n}`,
    noneDead: "当前没有标记为不可访问的链接。",
    mechanism: "巡检流程",
    steps: [
      "GitHub Actions 按周定时运行 scripts/check_links.py。",
      "脚本并发请求每个分享页，按关键字与状态码判断是否仍可访问。",
      "结果写回对应版本 JSON 里 links 的 status 与 last_checked_at。",
      "提交触发 Cloudflare Pages 重新构建，页面上的状态即时更新。",
    ],
    note: "巡检只确认分享页能否打开，不代表文件内容未被替换；下载后请用页面上的校验码自行核对。",
    aboutLink: "了解数据来源与免责说明",
    never: "未探测",
    viewAll: "查看全部链接",
    viewAllHint: "按产品与版本展开，逐条查看文件名、校验码与全部来源",
    allTitle: "全部镜像",
    allLead: "左侧按产品筛选，右侧展开版本即可查看每个下载源与巡检状态。",
    filterByProduct: "按产品筛选",
    filterAll: "README",
    readme: {
      title: "README",
      intro:
        "本页收录可公开获取的操作系统离线安装镜像。ISOLib 只整理文件名、版本、架构、校验码和下载来源，不托管 ISO 文件。",
      sections: [
        {
          title: "下载前",
          items: [
            "确认架构、语言和镜像类型与目标设备一致。",
            "安装前备份重要数据，并核对授权许可。",
          ],
        },
        {
          title: "校验文件",
          items: [
            "下载后对照详情页 SHA-256 / SHA-512 校验码，不一致不要安装。",
            "镜像站、网盘或对象存储分享可能限速或迁移，文件是否被替换仍以校验码为准。",
          ],
        },
        {
          title: "关于商业系统",
          items: [
            "Windows、Office 等内容通常需要订阅、授权或媒体创建工具才能获取原始镜像。",
            "未登记可靠公开来源、缺少校验码或状态长期不明的版本，不会进入公开列表。",
          ],
        },
      ],
    },
    file: "文件",
    date: "日期",
    size: "大小",
    sha: "SHA-256",
    sources: "下载源",
    expand: "展开",
    collapse: "收起",
    noLinks: "该版本尚未登记下载链接。",
  },
  about: {
    title: "关于 ISOLib",
    lead: (releases: number, links: number, products: number) =>
      `${releases} 个版本 · ${links} 条链接 · ${products} 个产品`,
    lead2: (date: string) => `巡检状态最近更新于 ${date}`,
    leadFallback: "索引与巡检自建站起持续维护",
    blocks: [
      {
        title: "这是什么",
        paragraphs: [
          "ISOLib 是一个系统镜像索引站。它不做文件托管，也不做下载加速，只负责把「哪个版本能下、文件叫什么、校验码是多少、有哪些来源」整理清楚。",
          "镜像本体始终存放在厂商服务器或第三方网盘里，本站只记录官方公布的文件信息，以及公开分享的网盘链接。",
        ],
      },
      {
        title: "信息从哪里来",
        paragraphs: [
          "版本号、文件名、发布日期与校验码（SHA-256 或 SHA-512）均来自厂商官方页面或官方校验文件（例如 Ubuntu 的 SHA256SUMS、Rocky 的 CHECKSUM）。未能在官方渠道核实的字段会明确标注为「未收录 / 待补充」，不会用猜测值填充。",
          "大小统一以 ≈ 展示，取自官方页面标注或按文件大小换算。",
        ],
      },
      {
        title: "为什么有的来源标注「需登录」",
        paragraphs: [
          "网盘、对象存储等分享页可能要求先登录对应账号；网页无法判断你是否开通会员，因此只标注「需登录」，不写「需会员」。",
          "官方直链通常只保留厂商当前仍在提供的版本；公开镜像站提供的是官方发布的同名文件直链，下载后同样建议核对校验码。网盘分享是否需要登录、是否限速，以各家规则为准。",
        ],
      },
      {
        title: "链接失效怎么处理",
        paragraphs: [
          "巡检脚本按周期探测分享页，发现失效会把状态改为「不可访问」，但不会自动替换成来源不明的链接——那正是镜像站最容易出安全问题的地方。",
          "失效链接会保留在页面上并标注，等待人工重新上传后更新；新补的链接先标记为「待巡检」，确认能打开后再转为「可访问」。",
        ],
      },
      {
        title: "版权与免责",
        paragraphs: [
          "各系统与软件的版权归对应厂商、社区或基金会所有。本站不主张任何镜像文件的版权，也不提供激活、破解或绕过授权的方法。",
          "所有链接均指向第三方公开分享页或公共镜像站，本站无法保证其内容完整性、可用性与合法性。请在下载后使用页面上的校验码核对，并自行判断来源是否符合你的使用场景与授权条件。",
        ],
      },
    ],
    outro: "想直接开始挑？回首页分步向导，或查看链接巡检状态。",
    outroHome: "首页的分步向导",
    outroStatus: "巡检状态",
  },
  changelog: {
    title: "更新日志",
    lead: "站点结构、镜像收录与链接维护的记录。",
    added: "新增",
    updated: "更新",
    fixed: "修复",
    removed: "移除",
  },
  faq: {
    title: "常见问题",
    lead: "关于 ISOLib、ISO 文件与安装的几个高频问题。",
  },
  footer: {
    tagline1: "系统镜像与校验码集中收录",
    tagline2: "按系统与版本筛选，即可获取下载地址",
    cta: "开始筛选",
    count: (n: number) => `可用镜像版本：${n}`,
    license: "关于本站",
    bugs: "巡检状态",
    allLinks: "全部镜像",
    contact: "反馈建议",
    mail: "联系",
  },
  notFound: {
    title: "这一页不存在",
    lead: "可能是版本已下架、链接已调整，或者地址拼错了。",
    back: "回到首页",
    browse: "按分类进入",
  },
  common: { home: "首页", officialPage: "厂商官方页面" },
};

type Dict = typeof cn;

const en: Dict = {
  nav: { home: "Home", changelog: "Changelog", faq: "FAQ", menu: "Open menu", close: "Close menu" },
  langSwitch: "中文",
  langButton: "Switch language",
  hero: {
    docLabel: "ISO document",
    lines: ["Download system images", "without hunting vendor sites", "filter by system and version", "get the download link"],
    sub1: "Reinstalling an operating system,",
    sub2: "or switching to a Linux distribution?",
    cta: "Start filtering",
    count: (n: number) => `${n} ISO versions available`,
    chips: "Popular",
  },
  flow: {
    step1: "Family",
    step2: "Operating System",
    step3: "Version",
    step4: "Download",
    hint1: "Pick a family, then choose a system",
    ghost2: "Choose a family above to expand the systems",
    hint2: (n: number) => `${n} systems`,
    hint3: (n: number) => `${n} versions`,
    hint4: "Match the checksum, then pick a source",
    productsCount: (n: number) => `${n} products`,
    supported: "Supported",
    discontinued: "Discontinued",
    latest: "Latest",
    emptyGroup: "No versions in this group. Switch to the other tab.",
    variantCount: (n: number) => `${n} images`,
    stepBuild: "Build",
    stepEdition: "Edition",
    stepMedia: "Media",
    stepLanguage: "Language",
    stepArch: "Architecture",
    hintAttr: (n: number) => `${n} options`,
    hintDownload: "Check the checksum and size, then pick a source",
    service: "Service",
    server: "Server",
    mirror: "Mirror",
    pansite: "Cloud drive",
    download: "Download",
    recommended: "Recommended",
    changeVersion: "Change version",
    restart: "Restart",
    downloadLink: "Download",
    open: "Open",
    copyLink: "Copy link",
    dead: "Unreachable",
    signin: "Sign in",
    accessCode: (code: string) => `Code ${code}`,
  },
  release: {
    filename: "File name",
    category: "Category",
    operatingSystem: "Operating system",
    copyName: "Copy file name",
    copied: "Copied",
    sha: "SHA-256",
    sha512: "SHA-512",
    shaMissing: "Not collected · pending",
    shaOk: "Official checksum collected",
    copySha: "Copy checksum",
    build: "Build",
    size: "Size",
    version: "Version",
    channel: "Release channel",
    edition: "Edition",
    language: "Language",
    arch: "Architecture",
    releaseDate: "Release date",
    eol: "End of support",
    supportUntil: "Supported until",
    eolUnknown: "See vendor announcement",
    notes: "Install notes",
    freeSources: (n: number) => `Direct download · ${n} sources`,
    memberSources: (n: number) => `Cloud drives · ${n} sources`,
    officialPage: "Vendor page",
    statusPage: "Check status",
    verifyTitle: "Verify before installing",
    verifyDesc: "Run any command below. The output must match the checksum above exactly.",
    otherVersions: (name: string) => `Other ${name} versions`,
    usable: (n: number) => `${n} links reachable`,
    statusNote:
      "Statuses are written by the weekly checker. Reachable means the last request returned HTTP 200; pending means it has not been probed or the site could not be judged; unreachable means HTTP 404, 410 or a dead-share notice. This only reflects whether the link opens, not whether the shared file still exists.",
    statusNoteTitle: "Status: reachable / pending / unreachable",
    shaHintYes: "Includes the official checksum",
    shaHintNo: "Checksum not recorded yet — verify it yourself",
    breadcrumb: "Release",
  },
  browse: { leading: "products", otherFamilies: "Other families", tip: "Pick a product to see versions, or use the home wizard." },
  product: {
    supportedGroup: (n: number) => `Supported · ${n}`,
    stoppedGroup: (n: number) => `Discontinued · ${n}`,
    otherProducts: (name: string) => `More in ${name}`,
    officialPage: "Vendor page",
    cadence: "Cadence",
    count: (n: number) => `${n} versions`,
  },
  status: {
    title: "Check status",
    lead: (active: number, unchecked: number, dead: number) => `${active} reachable · ${unchecked} pending · ${dead} unreachable`,
    checked: (date: string) => `Last check ${date}`,
    waiting: "Awaiting the first check",
    stats: ["Reachable", "Pending", "Unreachable", "Total links"],
    byProvider: "By download source",
    mirrorNote: "Mirrors registered without a verified ISO direct link show 0. Guessed links are not added before verification.",
    table: ["Source", "Reachable", "Pending", "Unreachable", "Last check"],
    deadTitle: (n: number) => `Unreachable links · ${n}`,
    noneDead: "No link is currently marked as unreachable.",
    mechanism: "Check process",
    steps: [
      "GitHub Actions runs scripts/check_links.py on a weekly schedule.",
      "The script requests every share page and decides by status code and keywords.",
      "Results are written back to each link's status and last_checked_at in the version JSON.",
      "The commit triggers a Cloudflare Pages rebuild, so the page reflects the new state.",
    ],
    note: "A check only proves the share page still opens, not that the file is unchanged. Always verify with the checksum on the release page.",
    aboutLink: "Data sources and disclaimer",
    never: "never",
    viewAll: "View all links",
    viewAllHint: "Browse every product and version, with filenames, checksums and all sources",
    allTitle: "All images",
    allLead: "Filter by product on the left, then expand a version to inspect every source and its status.",
    filterByProduct: "Filter by product",
    filterAll: "README",
    readme: {
      title: "README",
      intro:
        "This page indexes publicly available offline installers for operating systems. ISOLib records filenames, versions, architectures, checksums and download sources; it does not host ISO files.",
      sections: [
        {
          title: "Before you download",
          items: [
            "Confirm the architecture, language and image type match the target device.",
            "Back up important data and check the license terms.",
          ],
        },
        {
          title: "Verify the file",
          items: [
            "After downloading, compare the file with the SHA-256 / SHA-512 checksum on the detail page; do not install a mismatched file.",
            "Mirrors, cloud drives or object-storage shares may throttle or move links; rely on the checksum to detect replaced files.",
          ],
        },
        {
          title: "Commercial systems",
          items: [
            "Windows, Office and similar content usually require a subscription, license or media creation tool to obtain the original image.",
            "Versions without a reliable public source, missing checksum or unclear long-term status are not listed.",
          ],
        },
      ],
    },
    file: "File",
    date: "Date",
    size: "Size",
    sha: "SHA-256",
    sources: "Sources",
    expand: "Expand",
    collapse: "Collapse",
    noLinks: "No download links recorded for this version.",
  },
  about: {
    title: "About ISOLib",
    lead: (releases: number, links: number, products: number) =>
      `${releases} versions · ${links} links · ${products} products`,
    lead2: (date: string) => `Check status last updated ${date}`,
    leadFallback: "Index and link checks have been maintained since launch",
    blocks: [
      {
        title: "What this is",
        paragraphs: [
          "ISOLib is an index, not a mirror. It does not host files or accelerate downloads. It only answers: which version can be downloaded, what the file is called, what its checksum is, and where it is shared.",
          "The images always live on vendor servers or third-party cloud drives. This site records the official file facts plus publicly shared links.",
        ],
      },
      {
        title: "Where the data comes from",
        paragraphs: [
          "Version numbers, file names, release dates and checksums (SHA-256 or SHA-512) come from vendor pages or official checksum files (Ubuntu SHA256SUMS, Rocky CHECKSUM, and so on). Fields that cannot be confirmed officially are marked as not collected rather than filled with guesses.",
          "Sizes are shown with ≈ and converted from the official file size.",
        ],
      },
      {
        title: "Why some sources say “sign in”",
        paragraphs: [
          "Cloud-drive and object-storage share pages may require signing in before showing a file. A website cannot see whether you hold a paid plan, so the label says “sign in”, not “membership required”.",
          "Official direct links usually cover only versions the vendor still publishes. Public mirrors serve the same official file directly, so verify its checksum after downloading. Cloud-drive sign-in requirements and speed limits depend on each provider.",
        ],
      },
      {
        title: "What happens when a link dies",
        paragraphs: [
          "The checker probes share pages on a schedule. An unreachable page is marked unreachable but never silently replaced with an unknown source — that is exactly where mirror sites get unsafe.",
          "Unreachable links stay visible with a label until a human uploads a replacement; new links start as pending and become reachable after a successful probe.",
        ],
      },
      {
        title: "Copyright and disclaimer",
        paragraphs: [
          "Copyright for each system or product belongs to its vendor, community or foundation. ISOLib claims no copyright over any image and provides no activation, cracking or licence-bypass method.",
          "Every link points to a third-party public share page or a public mirror. File integrity, availability and legality cannot be guaranteed. Verify with the checksum on the release page and judge whether the source fits your licence.",
        ],
      },
    ],
    outro: "Want to start right away? Go back to the home wizard or check the status page.",
    outroHome: "home wizard",
    outroStatus: "check status",
  },
  changelog: {
    title: "Changelog",
    lead: "Site structure, image catalogue and link maintenance.",
    added: "added",
    updated: "updated",
    fixed: "fixed",
    removed: "removed",
  },
  faq: {
    title: "FAQ",
    lead: "Common questions about ISOLib, ISO files and installing a system.",
  },
  footer: {
    tagline1: "System images and checksums in one index —",
    tagline2: "filter by system and version, then download",
    cta: "Pick an ISO",
    count: (n: number) => `ISO versions available: ${n}`,
    license: "About",
    bugs: "Check status",
    allLinks: "All images",
    contact: "Feedback",
    mail: "Contact",
  },
  notFound: {
    title: "This page does not exist",
    lead: "The version may be retired, the link moved, or the address is wrong.",
    back: "Back home",
    browse: "Browse by family",
  },
  common: { home: "Home", officialPage: "Vendor page" },
};

export const dict: Record<Locale, Dict> = { cn, en };

export function t(locale: Locale): Dict {
  return dict[locale];
}

export const familyText: Record<Locale, Record<Family, { label: string; zh: string; desc: string }>> = {
  cn: {
    windows: { label: "Windows", zh: "桌面与服务器系统", desc: "Windows 11 / 10 与 Server 2025 / 2022 的官方 ISO，含多版本合集、企业评估版与 LTSC。" },
    linux: { label: "Linux", zh: "发行版镜像", desc: "Ubuntu、Debian、Fedora、Linux Mint、Rocky、AlmaLinux、Arch，桌面与服务器都覆盖。" },
    office: { label: "Office", zh: "办公套件", desc: "Office 2021 与 Office LTSC 2024 的批量授权离线镜像，含中英文与 32/64 位。" },
  },
  en: {
    windows: { label: "Windows", zh: "Desktop & server", desc: "Official ISOs for Windows 11 / 10 and Server 2025 / 2022, including multi-edition, evaluation and LTSC media." },
    linux: { label: "Linux", zh: "Distributions", desc: "Ubuntu, Debian, Fedora, Linux Mint, Rocky, AlmaLinux and Arch, for desktop and server use." },
    office: { label: "Office", zh: "Productivity suites", desc: "Volume-licensed offline images for Office 2021 and Office LTSC 2024, in Chinese or English, 32 or 64 bit." },
  },
};

export const providerNames: Record<Locale, Record<string, string>> = {
  cn: {
    official: "官方直链",
    tuna: "清华镜像站",
    ustc: "中科大镜像站",
    aliyun: "阿里云镜像站",
    huawei: "华为云镜像站",
    bfsu: "北京外国语大学开源软件镜像站",
    cqu: "重庆大学开源软件镜像站",
    hernet: "河南省教科网开源软件镜像站",
    hit: "哈尔滨工业大学开源镜像站",
    hust: "华中科技大学开源镜像站",
    jcut: "荆楚理工学院开源镜像站",
    jlu: "吉林大学开源镜像站",
    lzuoss: "兰州大学开源社区镜像站",
    njtech: "南京工业大学开源软件镜像站",
    nju: "南京大学开源镜像站",
    nwafu: "Mirrors@NWAFU",
    nyist: "南阳理工学院开源软件镜像站",
    pku: "北京大学开源镜像站",
    qlut: "齐鲁工业大学开源软件镜像站",
    sau: "沈阳航空航天大学开源软件镜像站",
    sdu: "山东大学镜像站",
    sjtu_siyuan: "SJTUG 思源镜像站",
    sjtu_zhiyuan: "SJTUG 致远镜像站",
    sustech: "南方科技大学开源软件镜像站",
    wsyu: "武昌首义学院开源软件镜像站",
    xjtu: "西安交通大学软件镜像站",
    xtom: "XTOM 开源软件镜像站",
    xtom_ee: "XTOM 开源软件镜像站（爱沙尼亚）",
    xtom_nl: "XTOM 开源软件镜像站（荷兰）",
    xtom_sg: "XTOM 开源软件镜像站（新加坡）",
    zju: "浙江大学开源软件镜像站",
    bjtu: "北京交通大学自由与开源软件镜像站",
    bupt: "北京邮电大学开源软件镜像站",
    byrio: "北京邮电大学开源软件镜像站（BYRIO）",
    geekpie: "上海科技大学 GeekPie 开源镜像站",
    tuna_nano: "清华大学开源软件镜像站（NANO 节点）",
    tuna_neo: "清华大学开源软件镜像站（NEO 节点）",
    neusoft: "大连东软信息学院开源镜像站",
    njupt: "南京邮电大学开源软件镜像站",
    xtom_au: "XTOM 开源软件镜像站（澳大利亚）",
    xtom_de: "XTOM 开源软件镜像站（德国）",
    xtom_hk: "XTOM 开源软件镜像站（香港）",
    xtom_jp: "XTOM 开源软件镜像站（日本）",
    ynuosa: "云南大学开源镜像站",
    "123": "123 云盘",
    aliyunpan: "阿里云盘",
    quark: "夸克网盘",
    baidu: "百度网盘",
    xunlei: "迅雷云盘",
    guangya: "光鸭云盘",
    mega: "MEGA",
    gdrive: "谷歌云盘",
    terabox: "TeraBox",
    pikpak: "PikPak",
  },
  en: {
    official: "Official direct link",
    tuna: "TUNA mirror",
    ustc: "USTC mirror",
    aliyun: "Aliyun mirror",
    huawei: "Huawei Cloud mirror",
    bfsu: "BFSU mirror",
    cqu: "CQU mirror",
    hernet: "HERNET mirror",
    hit: "HIT mirror",
    hust: "HUST mirror",
    jcut: "JCUT mirror",
    jlu: "JLU mirror",
    lzuoss: "LZUOSS mirror",
    njtech: "NJTech mirror",
    nju: "NJU mirror",
    nwafu: "NWAFU mirror",
    nyist: "NYIST mirror",
    pku: "PKU mirror",
    qlut: "QLUT mirror",
    sau: "SAU mirror",
    sdu: "SDU mirror",
    sjtu_siyuan: "SJTUG Siyuan mirror",
    sjtu_zhiyuan: "SJTUG Zhiyuan mirror",
    sustech: "SUSTech CRA mirror",
    wsyu: "WSYU mirror",
    xjtu: "XJTU mirror",
    xtom: "XTOM mirror",
    xtom_ee: "XTOM EE mirror",
    xtom_nl: "XTOM NL mirror",
    xtom_sg: "XTOM SG mirror",
    zju: "ZJU mirror",
    bjtu: "BJTU mirror",
    bupt: "BUPT mirror",
    byrio: "BYRIO mirror",
    geekpie: "GeekPie mirror",
    tuna_nano: "TUNA.NANO mirror",
    tuna_neo: "TUNA.NEO mirror",
    neusoft: "DNUI mirror",
    njupt: "NJUPT mirror",
    xtom_au: "XTOM AU mirror",
    xtom_de: "XTOM DE mirror",
    xtom_hk: "XTOM HK mirror",
    xtom_jp: "XTOM JP mirror",
    ynuosa: "YNUOSA mirror",
    "123": "123Pan",
    aliyunpan: "Aliyun Drive",
    quark: "Quark",
    baidu: "Baidu Netdisk",
    xunlei: "Xunlei",
    guangya: "Guangya",
    mega: "MEGA",
    gdrive: "Google Drive",
    terabox: "TeraBox",
    pikpak: "PikPak",
  },
};

export const statusNames: Record<Locale, Record<string, string>> = {
  cn: { active: "可访问", dead: "不可访问", unchecked: "待巡检" },
  en: { active: "Reachable", dead: "Unreachable", unchecked: "Pending" },
};

/** 语言代码 → 当前界面语言下的写法，避免英文站出现「简体中文」这类中文串 */
export const languageNames: Record<Locale, Record<string, string>> = {
  cn: { "zh-CN": "简体中文", "en-US": "英语（美国）", mul: "多语言（含中文）" },
  en: {
    "zh-CN": "Chinese (Simplified)",
    "en-US": "English (US)",
    mul: "Multiple (incl. Chinese)",
    "多语言（含中文）": "Multiple (incl. Chinese)",
    "简体中文": "Chinese (Simplified)",
    "英语（美国）": "English (US)",
  },
};

export function languageLabel(locale: Locale, code: string, fallback?: string): string {
  const byName = fallback ? languageNames[locale][fallback] : undefined;
  return byName ?? languageNames[locale][code] ?? fallback ?? code;
}

const editionNames: Record<string, Record<Locale, string>> = {
  "DVD (完整)": { cn: "DVD (完整)", en: "DVD (full)" },
};

/** 少数非数字版本名需要按界面语言改写 */
const versionNames: Record<string, Record<Locale, string>> = {
  滚动版: { cn: "滚动版", en: "Rolling" },
};

export function versionLabel(locale: Locale, version: string): string {
  return versionNames[version]?.[locale] ?? version;
}

/** 镜像类型名称按界面语言改写；选项值仍保持原始值 */
export function editionLabel(locale: Locale, edition: string): string {
  return editionNames[edition]?.[locale] ?? edition;
}
