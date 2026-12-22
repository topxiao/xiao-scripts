// Clash Verge Rev 全局扩展脚本
// 适用：自建节点 + 在家用 EasyConnect 连公司内网
// 用法：订阅页「全局扩展脚本」→ 编辑文件 → 粘贴保存 → 重新选择订阅
// 注意：关闭设置中的「DNS 覆写」；先连 EasyConnect，再开代理

// 公司内网配置，不需要就留空
const COMPANY_DOMAINS = []; // 例 ["corp.example.com"]
const INTRANET_DNS = [];    // 例 ["10.1.1.53"]
const INTRANET_CIDRS = [];  // 例 ["10.1.0.0/16"]
// 强制直连的进程（需能识别本机进程，TUN 下最可靠）：EasyConnect 全家 + 下载工具（避免 BT 流量走 VPS）
const DIRECT_PROCESSES = [
  "EasyConnect", "SangforPromoteService", "ECAgent", "ECAgentProxy", "EasyMonitor",
  "qbittorrent", "Transmission", "Motrix", "aria2c", "Thunder",
];

const CDN = "https://fastly.jsdelivr.net/gh/MetaCubeX/meta-rules-dat";
const domesticDoH = ["https://223.5.5.5/dns-query", "https://doh.pub/dns-query"];
const foreignDoH = ["https://1.1.1.1/dns-query", "https://8.8.4.4/dns-query"];
const companyKeys = COMPANY_DOMAINS.map((d) => `+.${d}`);
const dnsCidrs = INTRANET_DNS.map((ip) => `${ip}/32`);

const dns = {
  "enable": true,
  "listen": "127.0.0.1:1053",
  "ipv6": false,
  "respect-rules": true,
  "use-system-hosts": false,
  "enhanced-mode": "fake-ip",
  "fake-ip-range": "198.18.0.1/16",
  "fake-ip-filter": [
    "+.lan", "+.local", "+.home.arpa", "+.in-addr.arpa", "+.ip6.arpa",
    "+.msftconnecttest.com", "+.msftncsi.com",
    "localhost.ptlogin2.qq.com", "localhost.sec.qq.com", "localhost.work.weixin.qq.com",
    "time.*.com", "time.*.gov", "+.pool.ntp.org", "time.apple.com", "+.push.apple.com",
    "+.stun.*.*", "+.stun.*.*.*", "+.stun.*.*.*.*",
    ...companyKeys,
  ],
  "default-nameserver": ["223.5.5.5", "119.29.29.29"],
  "nameserver": foreignDoH,
  "proxy-server-nameserver": domesticDoH,
  "direct-nameserver": domesticDoH,
  "direct-nameserver-follow-policy": true, // 直连域名也遵循 nameserver-policy（内网域名需要）
  "nameserver-policy": {
    "geosite:private,cn": domesticDoH,
    ...(companyKeys.length && INTRANET_DNS.length ? { [companyKeys.join(",")]: INTRANET_DNS } : {}),
  },
};

const sniffer = {
  "enable": true,
  "force-dns-mapping": true,
  "parse-pure-ip": true,
  "override-destination": false,
  "sniff": {
    "HTTP": { "ports": [80, "8080-8880"] },
    "TLS": { "ports": [443, 8443] },
    "QUIC": { "ports": [443, 8443] },
  },
  "skip-domain": ["+.push.apple.com", ...companyKeys],
};

const ruleset = (kind, name, behavior = "domain") => ({
  "type": "http", "format": "mrs", "behavior": behavior, "interval": 86400,
  "url": `${CDN}@meta/geo/${kind}/${name}.mrs`,
  "path": `./ruleset/${kind}-${name}.mrs`,
});
// 广告规则用 Sukka（误杀少、更新勤，与 Shadowrocket 配置一致）
const SUKKA = "https://ruleset.skk.moe/Clash";
const sukka = (kind, name, behavior) => ({
  "type": "http", "format": "text", "behavior": behavior, "interval": 43200,
  "url": `${SUKKA}/${kind}/${name}.txt`,
  "path": `./ruleset/sukka-${kind}-${name}.txt`,
});
const ruleProviders = {
  "private": ruleset("geosite", "private"),
  "ads": sukka("domainset", "reject", "domain"),
  "ads-extra": sukka("non_ip", "reject", "classical"),
  "ads-ip": sukka("ip", "reject", "classical"),
  "ai": ruleset("geosite", "category-ai-!cn"),
  "youtube": ruleset("geosite", "youtube"),
  "netflix": ruleset("geosite", "netflix"),
  "spotify": ruleset("geosite", "spotify"),
  "tiktok": ruleset("geosite", "tiktok"),
  "apple-cn": ruleset("geosite", "apple-cn"),
  "microsoft-cn": ruleset("geosite", "microsoft@cn"),
  "steam-cn": ruleset("geosite", "steam@cn"),
  "games-cn": ruleset("geosite", "category-games@cn"),
  "proxy": ruleset("geosite", "geolocation-!cn"),
  "cn": ruleset("geosite", "cn"),
  "telegram-ip": ruleset("geoip", "telegram", "ipcidr"),
};

// 内网规则始终最先匹配
const headRules = [
  ...COMPANY_DOMAINS.map((d) => `DOMAIN-SUFFIX,${d},直连`),
  ...[...INTRANET_CIDRS, ...dnsCidrs].map((c) => `IP-CIDR,${c},直连,no-resolve`),
  ...DIRECT_PROCESSES.map((p) => `PROCESS-NAME,${p},直连`),
];
const bodyRules = [
  "RULE-SET,private,直连",
  "RULE-SET,ads,广告拦截",
  "RULE-SET,ads-extra,广告拦截",
  "RULE-SET,apple-cn,直连",
  "RULE-SET,microsoft-cn,直连",
  "RULE-SET,steam-cn,直连",
  "RULE-SET,games-cn,直连",
  "DOMAIN-SUFFIX,push.apple.com,直连",
  // 境外 QUIC 拒绝，让浏览器回落 TCP（自建节点 UDP 质量普遍较差）
  "AND,((NETWORK,UDP),(DST-PORT,443),(RULE-SET,proxy)),REJECT",
  "RULE-SET,ai,AI",
  "RULE-SET,youtube,流媒体",
  "RULE-SET,netflix,流媒体",
  "RULE-SET,spotify,流媒体",
  "RULE-SET,tiktok,流媒体",
  "RULE-SET,proxy,节点选择",
  "RULE-SET,cn,直连",
  "RULE-SET,ads-ip,广告拦截,no-resolve",
  "RULE-SET,telegram-ip,节点选择,no-resolve",
  "GEOIP,LAN,直连,no-resolve",
  "GEOIP,CN,直连", // 不加 no-resolve：未收录的国内网站解析出国内 IP 也直连
  "MATCH,漏网之鱼",
];

const test = {
  "url": "https://www.gstatic.com/generate_204", "expected-status": 204,
  "interval": 300, "timeout": 3000, "lazy": true,
};
const icon = (n) => `https://fastly.jsdelivr.net/gh/Koolson/Qure@master/IconSet/Color/${n}.png`;
const proxyGroups = [
  // 默认自动选择；也可手动钉节点
  { "name": "节点选择", "type": "select", "proxies": ["自动选择"], "include-all": true, "icon": icon("Proxy") },
  { ...test, "name": "自动选择", "type": "url-test", "tolerance": 50, "include-all": true, "icon": icon("Auto") },
  { "name": "AI", "type": "select", "proxies": ["节点选择", "自动选择"], "include-all": true, "icon": icon("ChatGPT") },
  { "name": "流媒体", "type": "select", "proxies": ["节点选择", "自动选择", "直连"], "include-all": true, "icon": icon("Streaming") },
  { "name": "广告拦截", "type": "select", "proxies": ["REJECT", "直连"], "icon": icon("Advertising") },
  { "name": "直连", "type": "select", "proxies": ["DIRECT", "节点选择"], "icon": icon("Direct") },
  { "name": "漏网之鱼", "type": "select", "proxies": ["节点选择", "自动选择", "直连"], "icon": icon("Final") },
];

// 取规则的策略字段（跳过末尾的 no-resolve / src）
const target = (parts) => {
  let i = parts.length - 1;
  while (i > 0 && ["no-resolve", "src"].includes(parts[i])) i--;
  return parts[i];
};

function main(config) {
  const proxies = config.proxies || [];
  if (!proxies.length && !Object.keys(config["proxy-providers"] || {}).length) {
    throw new Error("配置文件中未找到任何代理");
  }

  Object.assign(config, {
    "unified-delay": true,
    "tcp-concurrent": true,
    "find-process-mode": "strict",
    "geo-auto-update": true,
    "geo-update-interval": 24,
    "geox-url": {
      "geoip": `${CDN}@release/geoip.dat`,
      "geosite": `${CDN}@release/geosite.dat`,
      "mmdb": `${CDN}@release/country.mmdb`,
    },
    "dns": dns,
    "sniffer": sniffer,
    "rule-providers": ruleProviders,
    "proxy-groups": proxyGroups,
  });

  // 只保留指向本脚本策略组的自定义规则（「编辑规则」里请用 直连/节点选择 等组名，而非 DIRECT/节点名）
  // 订阅自带规则通常指向 DIRECT/REJECT/节点名/其自身组名，一律丢弃
  const valid = new Set(proxyGroups.map((g) => g.name));
  const own = new Set([...headRules, ...bodyRules]);
  const preserved = (config.rules || []).filter((r) => {
    if (typeof r !== "string" || own.has(r) || /^(GEOIP,|MATCH,)/.test(r)) return false;
    const parts = r.split(",");
    return valid.has(target(parts)) && (parts[0] !== "RULE-SET" || parts[1] in ruleProviders);
  });
  config.rules = [...headRules, ...preserved, ...bodyRules];

  // TUN 开关由界面控制，这里只保证不接管内网流量
  const exclude = [...INTRANET_CIDRS, ...dnsCidrs];
  config.tun = {
    ...config.tun,
    "strict-route": false,
    ...(exclude.length ? { "route-exclude-address": exclude } : {}),
  };

  proxies.forEach((p) => { if (p.udp === undefined) p.udp = true; });
  return config;
}
