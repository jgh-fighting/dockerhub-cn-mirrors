# 国内 Docker Hub 镜像加速源

[![更新工作流](https://github.com/jgh-fighting/dockerhub-cn-mirrors/actions/workflows/update.yml/badge.svg)](https://github.com/jgh-fighting/dockerhub-cn-mirrors/actions/workflows/update.yml)

> 最近更新：**2026-12-31 17:07（Asia/Shanghai）**。当前单表共 **34** 个国内镜像源：**32** 个可用，**2** 个已失效。

本项目只维护国内镜像加速源。未连通且国内状态页也不在线的候选不会进入表格；已经进入表格的源在后续复测失败且状态页也不再显示在线时，才会保留并加删除线、写明原因。

探测对象为官方镜像 `library/alpine:latest`。自动测试必须完成 Registry `/v2/` 握手、Bearer token 换取（如服务端要求）以及有效 Docker/OCI manifest JSON 拉取；入口页、404、限流、超时、DNS 或 TLS 失败都不会通过。

> 定时任务运行在 GitHub Actions，通常为海外探测节点。已经入表的国内源若在海外节点临时失败，但 AnyE 或土薯状态仍显示在线，会标记为“可用（状态页）”，不会误加删除线；两边都失败时才标记为已失效。配置前请以自己所在网络的 `docker pull` 实测为准。

## 镜像源列表

| 镜像地址 | 名称 | 状态 | 说明 / 失效原因 | 最近测试 |
| --- | --- | --- | --- | --- |
| [https://docker.awsl9527.cn](https://docker.awsl9527.cn) | docker.awsl9527.cn | 可用 | 匿名 manifest 实测通过 | 2026-12-31 17:07 |
| [https://docker.shiran.icu](https://docker.shiran.icu) | docker.shiran.icu | 可用 | 匿名 manifest 实测通过 | 2026-12-31 17:07 |
| [https://docker.lefu.men](https://docker.lefu.men) | docker.lefu.men | 可用 | 匿名 manifest 实测通过 | 2026-12-31 17:07 |
| [https://dockerproxy.cool](https://dockerproxy.cool) | SUNBALCONY 1 | 可用 | 匿名 manifest 实测通过 | 2026-12-31 17:07 |
| [https://dockerproxy.net](https://dockerproxy.net) | DockerProxy | 可用 | 匿名 manifest 实测通过 | 2026-12-31 17:07 |
| [https://dockerhub-mirror-6m5.pages.dev](https://dockerhub-mirror-6m5.pages.dev) | dockerhub-mirror-6m5.pages.dev | 可用 | 匿名 manifest 实测通过 | 2026-12-31 17:07 |
| [https://docker.rimuru.cc](https://docker.rimuru.cc) | docker.rimuru.cc | 可用 | 匿名 manifest 实测通过 | 2026-12-31 17:07 |
| [https://dockerproxy.com](https://dockerproxy.com) | Docker 镜像代理 | 可用 | 匿名 manifest 实测通过 | 2026-12-31 17:07 |
| [https://hub.zstack.dpdns.org](https://hub.zstack.dpdns.org) | hub.zstack.dpdns.org | 可用 | 匿名 manifest 实测通过 | 2026-12-31 17:07 |
| [https://docker.mrxn.net](https://docker.mrxn.net) | docker.mrxn.net | 可用 | 匿名 manifest 实测通过 | 2026-12-31 17:07 |
| [https://docker.1ms.run](https://docker.1ms.run) | 毫秒镜像 | 可用 | 匿名 manifest 实测通过 | 2026-12-31 17:07 |
| [https://docker.mybacc.com](https://docker.mybacc.com) | docker.mybacc.com | 可用 | 匿名 manifest 实测通过 | 2026-12-31 17:07 |
| [https://docker.1panel.dev](https://docker.1panel.dev) | docker.1panel.dev | 可用 | 匿名 manifest 实测通过 | 2026-12-31 17:07 |
| [https://hub.1panel.dev](https://hub.1panel.dev) | 1Panel 三方镜像源 | 可用 | 匿名 manifest 实测通过 | 2026-12-31 17:07 |
| [https://docker.m.daocloud.io](https://docker.m.daocloud.io) | DaoCloud | 可用 | 匿名 manifest 实测通过 | 2026-12-31 17:07 |
| [https://docker.xuanyuan.me](https://docker.xuanyuan.me) | 轩辕镜像 | 可用 | 匿名 manifest 实测通过 | 2026-12-31 17:07 |
| [https://docker-registry.nmqu.com](https://docker-registry.nmqu.com) | 奶昔论坛 | 可用（状态页） | 本次自动实测失败（镜像清单要求鉴权，当前探测点无法匿名拉取）；国内状态页仍显示在线，暂保留 | 2026-12-31 17:07 |
| [https://docker.1panel.live](https://docker.1panel.live) | 1Panel | 可用（状态页） | 本次自动实测失败（镜像清单要求鉴权，当前探测点无法匿名拉取）；国内状态页仍显示在线，暂保留 | 2026-12-31 17:07 |
| [https://docker.367231.xyz](https://docker.367231.xyz) | 1Panel 三方镜像源 | 可用（状态页） | 本次自动实测失败（请求被限流（HTTP 429））；国内状态页仍显示在线，暂保留 | 2026-12-31 17:07 |
| [https://docker.amingg.com](https://docker.amingg.com) | 爱铭网络 2 | 可用（状态页） | 本次自动实测失败（镜像清单要求鉴权，当前探测点无法匿名拉取）；国内状态页仍显示在线，暂保留 | 2026-12-31 17:07 |
| [https://docker.jiaxin.site](https://docker.jiaxin.site) | 简行镜像 | 可用（状态页） | 本次自动实测失败（域名无法解析（ENOTFOUND））；国内状态页仍显示在线，暂保留 | 2026-12-31 17:07 |
| [https://free.hubfast.cn](https://free.hubfast.cn) | HubFast | 可用（状态页） | 本次自动实测失败（镜像清单要求鉴权，当前探测点无法匿名拉取）；国内状态页仍显示在线，暂保留 | 2026-12-31 17:07 |
| [https://hub.amingg.com](https://hub.amingg.com) | 爱铭网络 1 | 可用（状态页） | 本次自动实测失败（镜像清单要求鉴权，当前探测点无法匿名拉取）；国内状态页仍显示在线，暂保留 | 2026-12-31 17:07 |
| [https://hub.rat.dev](https://hub.rat.dev) | 耗子面板 | 可用（状态页） | 本次自动实测失败（镜像清单要求鉴权，当前探测点无法匿名拉取）；国内状态页仍显示在线，暂保留 | 2026-12-31 17:07 |
| [https://proxy.vvvv.ee](https://proxy.vvvv.ee) | 离线镜像 | 可用（状态页） | 本次自动实测失败（镜像清单要求鉴权，当前探测点无法匿名拉取）；国内状态页仍显示在线，暂保留 | 2026-12-31 17:07 |
| [https://docker.1panel.top](https://docker.1panel.top) | docker.1panel.top | 可用（限流） | 镜像站返回 HTTP 429，服务端点在线但当前受到限流 | 2026-12-31 17:07 |
| [https://docker.fxxk.dedyn.io](https://docker.fxxk.dedyn.io) | docker.fxxk.dedyn.io | 可用（限流） | 镜像站返回 HTTP 429，服务端点在线但当前受到限流 | 2026-12-31 17:07 |
| [https://docker.fnnas.com](https://docker.fnnas.com) | 飞牛 NAS | 可用（需登录） | 来源标注需登录后使用；当前探测点：镜像清单返回 401，但未提供可解析的 Bearer 鉴权信息 | 2026-12-31 17:07 |
| [https://docker.hlmirror.com](https://docker.hlmirror.com) | 厚浪云 | 可用（需登录） | 来源标注需登录后使用；当前探测点：获取拉取令牌失败：请求超时（8000ms） | 2026-12-31 17:07 |
| [https://docker.xuanyuan.dev](https://docker.xuanyuan.dev) | 轩辕镜像 | 可用（需登录） | 来源标注需登录后使用；当前探测点：获取拉取令牌失败（令牌接口返回 HTTP 401 或非 JSON） | 2026-12-31 17:07 |
| [https://docker.xuanyuan.run](https://docker.xuanyuan.run) | 轩辕镜像 | 可用（需登录） | 来源标注需登录后使用；当前探测点：获取拉取令牌失败（令牌接口返回 HTTP 401 或非 JSON） | 2026-12-31 17:07 |
| [https://mirror.ccs.tencentyun.com](https://mirror.ccs.tencentyun.com) | 腾讯云镜像仓库 | 可用（仅特定网络） | 来源标注仅特定网络或云内网可用；当前探测点：域名无法解析（ENOTFOUND） | 2026-12-31 17:07 |
| ~~https://docker.sparkcr.cn~~ | ~~SparkCR~~ | 已失效 | DNS 临时解析失败（EAI_AGAIN） | 2026-12-31 17:07 |
| ~~https://docker.gmssh.com~~ | ~~docker.gmssh.com~~ | 已失效 | 镜像清单要求鉴权，当前探测点无法匿名拉取 | 2026-12-31 17:07 |

### 快速配置 `daemon.json`

下面仅取当前可用源中优先通过匿名实测的前 8 个，可按需删减：

```json
{
  "registry-mirrors": [
    "https://docker.awsl9527.cn",
    "https://docker.shiran.icu",
    "https://docker.lefu.men",
    "https://dockerproxy.cool",
    "https://dockerproxy.net",
    "https://dockerhub-mirror-6m5.pages.dev",
    "https://docker.rimuru.cc",
    "https://dockerproxy.com"
  ]
}
```

修改 `/etc/docker/daemon.json` 后执行 `sudo systemctl daemon-reload && sudo systemctl restart docker`；Docker Desktop 用户可在 **Settings > Docker Engine** 中合并该字段。

## 本地运行

```bash
npm test
npm run update
```

更新脚本使用 Node.js 20+ 内置 `fetch`，无第三方依赖。已入表源及其当前状态保存在 [`data/mirrors.json`](data/mirrors.json)，README 表格由同一份数据自动生成。

## License

MIT
