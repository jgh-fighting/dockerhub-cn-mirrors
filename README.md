# 国内 Docker Hub 镜像加速源

[![更新工作流](https://github.com/jgh-fighting/dockerhub-cn-mirrors/actions/workflows/update.yml/badge.svg)](https://github.com/jgh-fighting/dockerhub-cn-mirrors/actions/workflows/update.yml)

> 最近更新：**2026-12-16 16:35（Asia/Shanghai）**。当前单表共 **16** 个国内镜像源：**16** 个可用，**0** 个已失效。

本项目只维护国内镜像加速源，初始化时只写入匿名真实拉取成功的源。未连通的新候选不会出现在表格中；只有已经进入表格的源，在后续复测失败时才保留并加删除线、写明原因。

探测对象为官方镜像 `library/alpine:latest`。自动测试必须完成 Registry `/v2/` 握手、Bearer token 换取（如服务端要求）以及有效 Docker/OCI manifest JSON 拉取；入口页、404、限流、超时、DNS 或 TLS 失败都不会通过。

> 定时任务运行在 GitHub Actions，通常为海外探测节点。已经入表的国内源若在海外节点临时失败，但 AnyE 或土薯状态仍显示在线，会标记为“可用（状态页）”，不会误加删除线；两边都失败时才标记为已失效。配置前请以自己所在网络的 `docker pull` 实测为准。

## 镜像源列表

| 镜像地址 | 名称 | 状态 | 说明 / 失效原因 | 最近测试 | 收录来源 |
| --- | --- | --- | --- | --- | --- |
| [https://docker.awsl9527.cn](https://docker.awsl9527.cn) | docker.awsl9527.cn | 可用 | 匿名 manifest 实测通过 | 2026-12-16 16:35 | dongyubin |
| [https://docker.lefu.men](https://docker.lefu.men) | docker.lefu.men | 可用 | 匿名 manifest 实测通过 | 2026-12-16 16:35 | dongyubin |
| [https://docker.mrxn.net](https://docker.mrxn.net) | docker.mrxn.net | 可用 | 匿名 manifest 实测通过 | 2026-12-16 16:35 | dongyubin |
| [https://dockerproxy.net](https://dockerproxy.net) | DockerProxy | 可用 | 匿名 manifest 实测通过 | 2026-12-16 16:35 | AnyE 状态页、土薯、Mirror Monitor、Mirror Lens、dongyubin |
| [https://docker.1ms.run](https://docker.1ms.run) | 毫秒镜像 | 可用 | 匿名 manifest 实测通过 | 2026-12-16 16:35 | AnyE 状态页、土薯、Mirror Monitor、Mirror Lens、dongyubin |
| [https://dockerproxy.cool](https://dockerproxy.cool) | SUNBALCONY 1 | 可用 | 匿名 manifest 实测通过 | 2026-12-16 16:35 | AnyE 状态页 |
| [https://docker.mybacc.com](https://docker.mybacc.com) | docker.mybacc.com | 可用 | 匿名 manifest 实测通过 | 2026-12-16 16:35 | dongyubin |
| [https://dockerproxy.com](https://dockerproxy.com) | Docker 镜像代理 | 可用 | 匿名 manifest 实测通过 | 2026-12-16 16:35 | Mirror Monitor、y0ngb1n Gist、Thanks-Mirror |
| [https://hub.1panel.dev](https://hub.1panel.dev) | 1Panel 三方镜像源 | 可用 | 匿名 manifest 实测通过 | 2026-12-16 16:35 | AnyE 状态页 |
| [https://docker.1panel.dev](https://docker.1panel.dev) | docker.1panel.dev | 可用 | 匿名 manifest 实测通过 | 2026-12-16 16:35 | Mirror Monitor、Mirror Lens、dongyubin |
| [https://docker.sparkcr.cn](https://docker.sparkcr.cn) | SparkCR | 可用 | 匿名 manifest 实测通过 | 2026-12-16 16:35 | AnyE 状态页 |
| [https://docker.1panel.live](https://docker.1panel.live) | 1Panel | 可用（状态页） | 本次自动实测失败（镜像清单要求鉴权，当前探测点无法匿名拉取）；国内状态页仍显示在线，暂保留 | 2026-12-16 16:35 | AnyE 状态页、土薯、Mirror Monitor、dongyubin |
| [https://docker.m.daocloud.io](https://docker.m.daocloud.io) | DaoCloud | 可用（状态页） | 本次自动实测失败（请求超时（6000ms））；国内状态页仍显示在线，暂保留 | 2026-12-16 16:35 | AnyE 状态页、土薯、Mirror Monitor、Mirror Lens、dongyubin、y0ngb1n Gist、DaoCloud、Thanks-Mirror |
| [https://docker.xuanyuan.me](https://docker.xuanyuan.me) | 轩辕镜像 | 可用（状态页） | 本次自动实测失败（请求超时（15000ms））；国内状态页仍显示在线，暂保留 | 2026-12-16 16:35 | AnyE 状态页、土薯、Mirror Monitor、Mirror Lens、dongyubin |
| [https://free.hubfast.cn](https://free.hubfast.cn) | HubFast | 可用（状态页） | 本次自动实测失败（镜像清单要求鉴权，当前探测点无法匿名拉取）；国内状态页仍显示在线，暂保留 | 2026-12-16 16:35 | 土薯、Mirror Monitor、dongyubin |
| [https://proxy.vvvv.ee](https://proxy.vvvv.ee) | 离线镜像 | 可用（状态页） | 本次自动实测失败（镜像清单要求鉴权，当前探测点无法匿名拉取）；国内状态页仍显示在线，暂保留 | 2026-12-16 16:35 | 土薯、Mirror Monitor、dongyubin |

### 快速配置 `daemon.json`

下面仅取当前可用源中优先通过匿名实测的前 8 个，可按需删减：

```json
{
  "registry-mirrors": [
    "https://docker.awsl9527.cn",
    "https://docker.lefu.men",
    "https://docker.mrxn.net",
    "https://dockerproxy.net",
    "https://docker.1ms.run",
    "https://dockerproxy.cool",
    "https://docker.mybacc.com",
    "https://dockerproxy.com"
  ]
}
```

修改 `/etc/docker/daemon.json` 后执行 `sudo systemctl daemon-reload && sudo systemctl restart docker`；Docker Desktop 用户可在 **Settings > Docker Engine** 中合并该字段。

## 收录与更新规则

1. 只保留来自国内镜像清单、面向中国大陆网络使用的加速源；AnyE 明确标注位于美国、香港、日本等境外地区的节点不纳入。
2. 初始化时只收录本次匿名真实拉取成功的国内源；没有连通的新候选只参与后续探测，不会写进表格。
3. 每个已入表源都会继续复测。后续某次测试失败，且 AnyE、土薯也没有显示在线时，才把它标记为已失效，并加上删除线和具体原因。
4. 已加删除线的源如果在后续测试中恢复，会自动取消删除线并回到可用状态。
5. 定时任务配置为 `02:00 UTC` 的周一至周五，即北京时间工作日 10:00；GitHub Actions 的定时触发可能有少量排队延迟。

## 数据来源

- [AnyE Docker Hub 状态页](https://status.anye.xyz/status/hub)：抓取成功，解析 22 个唯一候选
- [土薯在线工具镜像源列表](https://toolshu.com/docker-mirror)：抓取成功，解析 13 个唯一候选
- [mcwlgzs/docker-mirror-monitor 候选池](https://raw.githubusercontent.com/mcwlgzs/docker-mirror-monitor/master/mirror_candidates.php)：抓取成功，解析 43 个唯一候选
- [zggnh12345/mirror-lens 内置源](https://raw.githubusercontent.com/zggnh12345/mirror-lens/main/internal/discover/seed.go)：抓取成功，解析 15 个唯一候选
- [dongyubin/DockerHub](https://raw.githubusercontent.com/dongyubin/DockerHub/main/README.md)：抓取成功，解析 75 个唯一候选
- [y0ngb1n 国内 Docker Hub 加速器 Gist](https://gist.githubusercontent.com/y0ngb1n/7e8f16af3242c7815e7ca2f0833d3ea6/raw/docker-registry-mirrors.md)：抓取成功，解析 12 个唯一候选
- [DaoCloud/public-image-mirror](https://raw.githubusercontent.com/DaoCloud/public-image-mirror/main/README.md)：抓取成功，解析 1 个唯一候选
- [kubesre/docker-registry-mirrors](https://raw.githubusercontent.com/kubesre/docker-registry-mirrors/main/README.md)：抓取成功，解析 1 个唯一候选
- [eryajf/Thanks-Mirror](https://raw.githubusercontent.com/eryajf/Thanks-Mirror/main/README.md)：抓取成功，解析 4 个唯一候选

## 本地运行

```bash
npm test
npm run update
```

更新脚本使用 Node.js 20+ 内置 `fetch`，无第三方依赖。已入表源及其当前状态保存在 [`data/mirrors.json`](data/mirrors.json)，README 表格由同一份数据自动生成。

## License

MIT
