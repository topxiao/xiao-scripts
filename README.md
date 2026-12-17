# xiao-scripts

服务器运维脚本与代理客户端配置。按需要选择：

| 脚本 | 用途 | 修改 SSH 配置 | 修改 UFW |
| --- | --- | --- | --- |
| [`setup-ssh.sh`](./setup-ssh.sh) | 添加内置公钥并配置仅密钥登录 | 是 | 否 |
| [`setup-ufw.sh`](./setup-ufw.sh) | 安装并加固 UFW | 否 | 是，会重置现有规则 |
| [`setup-ssh-ufw.sh`](./setup-ssh-ufw.sh) | 同时配置 SSH 密钥登录与 UFW | 是 | 是，会重置现有规则 |

三个脚本都需要 root 权限。SSH 脚本会把仓库内置公钥加入 `/root/.ssh/authorized_keys`，重复运行不会重复添加。

## 只配置 SSH 密钥登录：`setup-ssh.sh`

从 GitHub Raw 地址直接运行：

```bash
sudo bash <(curl -fsSL https://raw.githubusercontent.com/topxiao/xiao-scripts/main/setup-ssh.sh)
```

也可以先下载，再执行：

```bash
curl -fsSLo setup-ssh.sh https://raw.githubusercontent.com/topxiao/xiao-scripts/main/setup-ssh.sh
sudo bash setup-ssh.sh
```

脚本会禁用 SSH 密码和键盘交互认证，并限制 root 仅通过公钥登录；不会修改 UFW，也不会安装软件包。

## 只配置 UFW：`setup-ufw.sh`

不传参数时进入交互模式，依次询问需要开放的 TCP 端口，以及是否开放 `2096/tcp`（默认开放）：

```bash
sudo bash <(curl -fsSL https://raw.githubusercontent.com/topxiao/xiao-scripts/main/setup-ufw.sh)
```

也可以使用非交互模式。以下示例开放 `39412/tcp`，并默认开放 `2096/tcp`：

```bash
sudo bash <(curl -fsSL https://raw.githubusercontent.com/topxiao/xiao-scripts/main/setup-ufw.sh) 39412
```

不开放 `2096/tcp`：

```bash
sudo bash <(curl -fsSL https://raw.githubusercontent.com/topxiao/xiao-scripts/main/setup-ufw.sh) 39412 --no-2096
```

如果脚本已下载到本地，将 Raw 命令中的进程替换部分换成 `setup-ufw.sh` 即可。

## 同时配置 SSH 与 UFW：`setup-ssh-ufw.sh`

不传参数时进入交互模式：

```bash
sudo bash <(curl -fsSL https://raw.githubusercontent.com/topxiao/xiao-scripts/main/setup-ssh-ufw.sh)
```

非交互模式的端口参数与 `setup-ufw.sh` 相同：

```bash
# 开放 39412/tcp，并默认开放 2096/tcp
sudo bash <(curl -fsSL https://raw.githubusercontent.com/topxiao/xiao-scripts/main/setup-ssh-ufw.sh) 39412

# 开放 39412/tcp，但不开放 2096/tcp
sudo bash <(curl -fsSL https://raw.githubusercontent.com/topxiao/xiao-scripts/main/setup-ssh-ufw.sh) 39412 --no-2096
```

## UFW 规则

两个涉及 UFW 的脚本都会先安装 UFW，再重置全部现有规则，然后设置：

- 默认拒绝入站连接，允许出站连接。
- 开放 `22/tcp`、`443/tcp`、`443/udp` 和指定的额外 TCP 端口。
- 默认开放 `2096/tcp`；传入 `--no-2096` 或在交互提示中选择 `n` 时跳过。

## 执行前注意

- UFW 脚本会清除服务器上已有的全部 UFW 规则。运行前确认没有其他必须保留的规则。
- UFW 配置只放行 `22/tcp` 作为 SSH 端口。如果服务器 SSH 使用其他端口，需先调整脚本中的规则，避免远程连接中断。
- SSH 脚本会禁用密码登录。运行后保持当前 SSH 会话，验证公钥登录正常后再断开。
- 脚本内置的是 SSH 公钥，不包含私钥。
- 脚本面向使用 `systemctl` 和 `sshd_config.d` 的 Debian/Ubuntu 系统；其他发行版可能需要调整服务名或配置路径。

## v2rayN 分流规则：`v2rayn/xiao-routing.json`

v2rayN 路由规则集(JSON 数组),基于白名单思路,共 13 条规则,按以下分层顺序匹配:

- 阻断/基础直连:UDP 443 阻断、`bittorrent` 直连、局域网(`private`)直连、广告拦截(`category-ads-all`)
- 海外/专用分流:币圈(`category-cryptocurrency` → `台湾专用`)、Google、AI(`category-ai-!cn`)、YouTube、Telegram(含 `geosite`/`geoip`)、国外公共 DNS
- 国内直连:国内 CDN(`apple-cn`/`microsoft@cn`/`steam@cn`)、国内公共 DNS、`geosite:cn`/`geoip:cn` 直连;末尾不写 `0-65535`,由内核默认 `proxy` 兜底,避免截胡 Xray 内置 `direct-dns` 规则

使用:v2rayN → 设置 → 路由设置 → 添加规则集 → 导入规则 → 从文件中导入规则。文件不含任何节点凭据或个人/内网域名;如需公司内网或个人域名直连,导入后在 `币圈专用` 上方自行新增一条 `direct` 规则即可。其中 `币圈专用` 引用了自定义策略组 `台湾专用`,在新环境导入前需先创建同名策略组(或将对应 `outboundTag` 改为 `proxy`)。修改后用 `python3 -m json.tool v2rayn/xiao-routing.json >/dev/null` 校验语法。

## Clash Verge Rev 全局扩展脚本：`clash/xiao-clash.js`

适用于自建节点与 EasyConnect 公司内网共存场景的 Mihomo 全局扩展脚本，使用 MetaCubeX 官方 `.mrs` 规则集（jsDelivr 镜像），精简为 6 个代理组：

- **代理组**：`节点选择`、`自动选择`（url-test）、`AI`（不给直连）、`流媒体`（YouTube / Netflix / Spotify / TikTok）、`直连`、`漏网之鱼`
- **DNS 与嗅探**：Fake-IP + `respect-rules` + `direct-nameserver-follow-policy`；开启 TLS/HTTP/QUIC 嗅探；`geox-url` 走 jsDelivr 自动更新
- **内网与前置规则**：顶部预留 `COMPANY_DOMAINS` / `INTRANET_DNS` / `INTRANET_CIDRS`（默认空数组，不提交敏感信息）；EasyConnect 与常见下载工具进程直连（TUN 模式下生效）；自动保留「编辑规则」中添加的有效前置规则

使用：Clash Verge Rev → 订阅页「全局扩展脚本」→ 右键「编辑文件」→ 粘贴保存 → 重新点选当前订阅生效（关闭设置中的「DNS 覆写」）。修改后用 `node --check clash/xiao-clash.js` 校验语法。

## 自建节点转 Clash YAML 工具：`clash/node-to-yaml.html`

单文件离线静态页面，浏览器直接打开即可使用（纯本地解析、零网络请求），支持将 `vless://`（含 Reality）、`hy2://` / `hysteria2://`、`tuic://`（v5）、`anytls://`、`vmess://`、`trojan://`、`ss://` 以及 Base64 订阅内容转换为 Mihomo 标准 YAML：

- **完整配置（默认）**：内置 `xiao-clash.js` 同款 DNS / Sniffer / TUN / 6 代理组 / 分流规则，支持可选填写公司内网与自定义前置规则，下载 `xiao-clash.yaml` 后可直接导入任意 Mihomo 内核客户端使用
- **空壳模板**：输出 `proxies` + 空 `proxy-groups`/`rules`（与 [`clash/XIAO.yaml`](./clash/XIAO.yaml) 结构一致），用于配合全局扩展脚本 `clash/xiao-clash.js`
- **仅 `proxies` 列表**：仅输出节点列表，便于追加到已有配置或作为 `proxy-providers` 文件使用

