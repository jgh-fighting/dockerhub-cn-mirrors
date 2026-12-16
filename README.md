# 国内 Docker Hub 镜像加速源

[![更新工作流](https://github.com/jgh-fighting/dockerhub-cn-mirrors/actions/workflows/update.yml/badge.svg)](https://github.com/jgh-fighting/dockerhub-cn-mirrors/actions/workflows/update.yml)

> 最近更新：**2026-12-16 16:26（Asia/Shanghai）**。每个工作日 10:00 自动抓取、实测并更新本页。

持续汇总国内可用的 Docker Hub 镜像加速源。失效源不会从历史中消失，而是加上删除线并写明原因；需登录、云内网或第三方状态页仍显示在线的源单独列出，不直接判定为失效。

## 当前概览

| 候选镜像源 | 匿名实测可用 | 受限或需登录 | 已失效 |
| ---: | ---: | ---: | ---: |
| 111 | 13 | 22 | 76 |

探测对象为官方镜像 `library/alpine:latest`。可用项需要完成 Registry `/v2/` 握手、Bearer token 换取（如服务端要求）以及真实 manifest JSON 拉取；只返回网页、401 挑战后仍无法拉取、超时、DNS 或 TLS 失败都不会被计为可用。

> 定时任务运行在 GitHub Actions（通常为海外探测节点），因此结果不等同于中国大陆每条宽带或每个地区的速度。若第三方状态页仍显示在线，会优先归入受限源而不直接加删除线。配置前仍请结合自己的网络实测，并优先选择明确维护、规则透明的服务。

## 匿名实测可用

| 镜像地址 | 名称 | 实测耗时 | 权限/网络 | 最近可用 | 收录来源 |
| --- | --- | ---: | --- | --- | --- |
| [https://dockerproxy.net](https://dockerproxy.net) | DockerProxy | 777 ms | 公开 | 2026-12-16 16:26 | AnyE 状态页、土薯、Mirror Monitor、Mirror Lens、dongyubin |
| [https://dockerproxy.cool](https://dockerproxy.cool) | SUNBALCONY 1 | 828 ms | 公开 | 2026-12-16 16:26 | AnyE 状态页 |
| [https://docker.awsl9527.cn](https://docker.awsl9527.cn) | docker.awsl9527.cn | 909 ms | 公开 | 2026-12-16 16:26 | dongyubin |
| [https://dockerproxy.com](https://dockerproxy.com) | Docker 镜像代理 | 1153 ms | 公开 | 2026-12-16 16:26 | Mirror Monitor、y0ngb1n Gist、Thanks-Mirror |
| [https://docker.lefu.men](https://docker.lefu.men) | docker.lefu.men | 1237 ms | 公开 | 2026-12-16 16:26 | dongyubin |
| [https://d.66.edu.pl](https://d.66.edu.pl) | d.66.edu.pl | 1899 ms | 公开 | 2026-12-16 16:26 | dongyubin |
| [https://docker.mrxn.net](https://docker.mrxn.net) | docker.mrxn.net | 2005 ms | 公开 | 2026-12-16 16:26 | dongyubin |
| [https://hub4.nat.tf](https://hub4.nat.tf) | 棉花云 4 | 2735 ms | 公开 | 2026-12-16 16:26 | AnyE 状态页 |
| [https://docker.mybacc.com](https://docker.mybacc.com) | docker.mybacc.com | 2758 ms | 公开 | 2026-12-16 16:26 | dongyubin |
| [https://docker.sparkcr.cn](https://docker.sparkcr.cn) | SparkCR | 3083 ms | 公开 | 2026-12-16 16:26 | AnyE 状态页 |
| [https://docker.1ms.run](https://docker.1ms.run) | 毫秒镜像 | 3439 ms | 公开 | 2026-12-16 16:26 | AnyE 状态页、土薯、Mirror Monitor、Mirror Lens、dongyubin |
| [https://docker.1panel.dev](https://docker.1panel.dev) | docker.1panel.dev | 4844 ms | 公开 | 2026-12-16 16:26 | Mirror Monitor、Mirror Lens、dongyubin |
| [https://hub.1panel.dev](https://hub.1panel.dev) | 1Panel 三方镜像源 | 6004 ms | 公开 | 2026-12-16 16:26 | AnyE 状态页 |

### 快速配置 `daemon.json`

下面仅取本次实测可用项中耗时最短的前 8 个，可按需删减：

```json
{
  "registry-mirrors": [
    "https://dockerproxy.net",
    "https://dockerproxy.cool",
    "https://docker.awsl9527.cn",
    "https://dockerproxy.com",
    "https://docker.lefu.men",
    "https://d.66.edu.pl",
    "https://docker.mrxn.net",
    "https://hub4.nat.tf"
  ]
}
```

修改 `/etc/docker/daemon.json` 后执行 `sudo systemctl daemon-reload && sudo systemctl restart docker`；Docker Desktop 用户可在 **Settings > Docker Engine** 中合并该字段。

## 受限源（不判定为失效）

以下地址本次未完成匿名 manifest 拉取，但已知需要登录、仅特定网络可用，或第三方状态页仍标记在线，因此保留地址并说明情况。

| 镜像地址 | 名称 | 受限原因 | 权限/网络 | 收录来源 | 最近检查 |
| --- | --- | --- | --- | --- | --- |
| [https://docker-0.unsee.tech](https://docker-0.unsee.tech) | docker-0.unsee.tech | 镜像站返回 HTTP 429，说明服务仍在线但当前受到限流，暂不判定为失效 | 公开 | dongyubin | 2026-12-16 16:26 |
| [https://docker-registry.nmqu.com](https://docker-registry.nmqu.com) | 奶昔论坛 | 第三方状态页仍显示在线；当前探测点失败：镜像清单要求鉴权，当前探测点无法匿名拉取 | 公开 | AnyE 状态页 | 2026-12-16 16:26 |
| [https://docker.1panel.live](https://docker.1panel.live) | 1Panel | 第三方状态页仍显示在线；当前探测点失败：镜像清单要求鉴权，当前探测点无法匿名拉取 | 公开 | AnyE 状态页、土薯、Mirror Monitor、dongyubin | 2026-12-16 16:26 |
| [https://docker.1panel.top](https://docker.1panel.top) | docker.1panel.top | 镜像站返回 HTTP 429，说明服务仍在线但当前受到限流，暂不判定为失效 | 公开 | Mirror Monitor、Mirror Lens | 2026-12-16 16:26 |
| [https://docker.367231.xyz](https://docker.367231.xyz) | 1Panel 三方镜像源 | 镜像站返回 HTTP 429，说明服务仍在线但当前受到限流，暂不判定为失效 | 公开 | AnyE 状态页 | 2026-12-16 16:26 |
| [https://docker.fnnas.com](https://docker.fnnas.com) | 飞牛 NAS | 来源标注需登录后使用；匿名探测：镜像清单返回 401，但未提供可解析的 Bearer 鉴权信息 | 需登录 | AnyE 状态页 | 2026-12-16 16:26 |
| [https://docker.fxxk.dedyn.io](https://docker.fxxk.dedyn.io) | docker.fxxk.dedyn.io | 镜像站返回 HTTP 429，说明服务仍在线但当前受到限流，暂不判定为失效 | 公开 | Mirror Lens、dongyubin | 2026-12-16 16:26 |
| [https://docker.hlmirror.com](https://docker.hlmirror.com) | 厚浪云 | 第三方状态页仍显示在线；当前探测点失败：获取拉取令牌失败（令牌接口返回 HTTP 401 或非 JSON） | 公开 | AnyE 状态页 | 2026-12-16 16:26 |
| [https://docker.jiaxin.site](https://docker.jiaxin.site) | 简行镜像 | 第三方状态页仍显示在线；当前探测点失败：域名无法解析（ENOTFOUND） | 公开 | 土薯、Mirror Monitor、dongyubin | 2026-12-16 16:26 |
| [https://docker.m.daocloud.io](https://docker.m.daocloud.io) | DaoCloud | 第三方状态页仍显示在线；当前探测点失败：请求超时（6000ms） | 公开 | AnyE 状态页、土薯、Mirror Monitor、Mirror Lens、dongyubin、y0ngb1n Gist、DaoCloud、Thanks-Mirror | 2026-12-16 16:26 |
| [https://docker.mhtsec.com](https://docker.mhtsec.com) | docker.mhtsec.com | 镜像站返回 HTTP 429，说明服务仍在线但当前受到限流，暂不判定为失效 | 公开 | dongyubin | 2026-12-16 16:26 |
| [https://docker.mirrors.ustc.edu.cn](https://docker.mirrors.ustc.edu.cn) | 科大镜像站 | 来源标注仅特定网络或云内网可用；当前探测点：域名无法解析（ENOTFOUND） | 仅特定网络 | Mirror Monitor、y0ngb1n Gist、Thanks-Mirror | 2026-12-16 16:26 |
| [https://docker.xuanyuan.dev](https://docker.xuanyuan.dev) | 轩辕镜像 | 来源标注需登录后使用；匿名探测：获取拉取令牌失败（令牌接口返回 HTTP 401 或非 JSON） | 需登录 | AnyE 状态页 | 2026-12-16 16:26 |
| [https://docker.xuanyuan.me](https://docker.xuanyuan.me) | 轩辕镜像 | 第三方状态页仍显示在线；当前探测点失败：请求超时（15000ms） | 公开 | AnyE 状态页、土薯、Mirror Monitor、Mirror Lens、dongyubin | 2026-12-16 16:26 |
| [https://docker.xuanyuan.run](https://docker.xuanyuan.run) | 轩辕镜像 | 来源标注需登录后使用；匿名探测：获取拉取令牌失败（令牌接口返回 HTTP 401 或非 JSON） | 需登录 | AnyE 状态页 | 2026-12-16 16:26 |
| [https://dockerhub.azk8s.cn](https://dockerhub.azk8s.cn) | Azure 中国镜像 | 来源标注仅特定网络或云内网可用；当前探测点：镜像站或上游异常（HTTP 502） | 仅特定网络 | Mirror Monitor、y0ngb1n Gist | 2026-12-16 16:26 |
| [https://free.hubfast.cn](https://free.hubfast.cn) | HubFast | 第三方状态页仍显示在线；当前探测点失败：镜像清单要求鉴权，当前探测点无法匿名拉取 | 公开 | 土薯、Mirror Monitor、dongyubin | 2026-12-16 16:26 |
| [https://hub.rat.dev](https://hub.rat.dev) | 耗子面板 | 第三方状态页仍显示在线；当前探测点失败：镜像清单要求鉴权，当前探测点无法匿名拉取 | 公开 | AnyE 状态页、土薯、Mirror Monitor、dongyubin | 2026-12-16 16:26 |
| [https://lispy.org](https://lispy.org) | lispy.org | 镜像站返回 HTTP 429，说明服务仍在线但当前受到限流，暂不判定为失效 | 公开 | dongyubin | 2026-12-16 16:26 |
| [https://lynn520.xyz](https://lynn520.xyz) | lynn520.xyz | 镜像站返回 HTTP 429，说明服务仍在线但当前受到限流，暂不判定为失效 | 公开 | dongyubin | 2026-12-16 16:26 |
| [https://mirror.ccs.tencentyun.com](https://mirror.ccs.tencentyun.com) | 腾讯云镜像仓库 | 来源标注仅特定网络或云内网可用；当前探测点：域名无法解析（ENOTFOUND） | 仅特定网络 | AnyE 状态页、Mirror Monitor、dongyubin、y0ngb1n Gist | 2026-12-16 16:26 |
| [https://proxy.vvvv.ee](https://proxy.vvvv.ee) | 离线镜像 | 第三方状态页仍显示在线；当前探测点失败：镜像清单要求鉴权，当前探测点无法匿名拉取 | 公开 | 土薯、Mirror Monitor、dongyubin | 2026-12-16 16:26 |

## 已失效镜像源（删除线）

以下地址既未通过真实拉取，也没有可信状态显示其当前在线。失效项保留在表中并加删除线，方便识别和追溯原因。

| 失效镜像源 | 名称 | 失效原因 | 收录来源 | 最近检查 |
| --- | --- | --- | --- | --- |
| ~~https://14850505.xyz~~ | ~~14850505.xyz~~ | 域名无法解析（ENOTFOUND） | dongyubin | 2026-12-16 16:26 |
| ~~https://666860.xyz~~ | ~~666860.xyz~~ | 镜像清单要求鉴权，当前探测点无法匿名拉取 | dongyubin | 2026-12-16 16:26 |
| ~~https://a.ussh.net~~ | ~~a.ussh.net~~ | 域名无法解析（ENOTFOUND） | dongyubin | 2026-12-16 16:26 |
| ~~https://aicarbon.xyz~~ | ~~aicarbon.xyz~~ | 域名无法解析（ENOTFOUND） | dongyubin | 2026-12-16 16:26 |
| ~~https://atomhub.openatom.cn~~ | ~~AtomHub 可信镜像仓库平台~~ | 不代理 Docker Hub（library/alpine:latest 返回 404） | Mirror Monitor、dongyubin | 2026-12-16 16:26 |
| ~~https://bjoo.org~~ | ~~bjoo.org~~ | 域名无法解析（ENOTFOUND） | dongyubin | 2026-12-16 16:26 |
| ~~https://cjie.eu.org~~ | ~~Docker Proxy 镜像加速~~ | 域名无法解析（ENOTFOUND） | dongyubin | 2026-12-16 16:26 |
| ~~https://dhub.kubesre.xyz~~ | ~~kubesre 公益镜像~~ | 清单接口返回 HTTP 200，但内容不是 JSON（可能是入口页或失效跳转） | dongyubin、kubesre | 2026-12-16 16:26 |
| ~~https://dislabaiot.xyz~~ | ~~dislabaiot.xyz~~ | 清单接口返回 HTTP 200，但内容不是 JSON（可能是入口页或失效跳转） | dongyubin | 2026-12-16 16:26 |
| ~~https://do.nark.eu.org~~ | ~~do.nark.eu.org~~ | 域名无法解析（ENOTFOUND） | Mirror Monitor | 2026-12-16 16:26 |
| ~~https://docker.1panel.work~~ | ~~docker.1panel.work~~ | 域名无法解析（ENOTFOUND） | Mirror Lens | 2026-12-16 16:26 |
| ~~https://docker.1panelproxy.com~~ | ~~docker.1panelproxy.com~~ | 镜像清单要求鉴权，当前探测点无法匿名拉取 | Mirror Monitor、dongyubin | 2026-12-16 16:26 |
| ~~https://docker.5z5f.com~~ | ~~docker.5z5f.com~~ | 域名无法解析（ENOTFOUND） | dongyubin | 2026-12-16 16:26 |
| ~~https://docker.aityp.com~~ | ~~渡渡鸟镜像同步站~~ | 镜像清单返回 401，但未提供可解析的 Bearer 鉴权信息 | Mirror Monitor、dongyubin | 2026-12-16 16:26 |
| ~~https://docker.amingg.com~~ | ~~爱铭网络 2~~ | 镜像清单要求鉴权，当前探测点无法匿名拉取 | AnyE 状态页、Mirror Monitor | 2026-12-16 16:26 |
| ~~https://docker.anye.icu~~ | ~~docker.anye.icu~~ | 域名无法解析（ENOTFOUND） | Mirror Lens | 2026-12-16 16:26 |
| ~~https://docker.anyhub.us.kg~~ | ~~docker.anyhub.us.kg~~ | 域名无法解析（ENOTFOUND） | Mirror Monitor、dongyubin | 2026-12-16 16:26 |
| ~~https://docker.chenby.cn~~ | ~~docker.chenby.cn~~ | 域名无法解析（ENOTFOUND） | dongyubin | 2026-12-16 16:26 |
| ~~https://docker.ckyl.me~~ | ~~docker.ckyl.me~~ | 清单接口返回 HTTP 200，但内容不是 JSON（可能是入口页或失效跳转） | dongyubin | 2026-12-16 16:26 |
| ~~https://docker.cloudlayer.icu~~ | ~~Docker Layer ICU 镜像加速~~ | 镜像清单要求鉴权，当前探测点无法匿名拉取 | dongyubin | 2026-12-16 16:26 |
| ~~https://docker.foreverlink.love~~ | ~~docker.foreverlink.love~~ | 域名无法解析（ENOTFOUND） | dongyubin | 2026-12-16 16:26 |
| ~~https://docker.hlyun.org~~ | ~~docker.hlyun.org~~ | 域名无法解析（ENOTFOUND） | Mirror Monitor | 2026-12-16 16:26 |
| ~~https://docker.hpcloud.cloud~~ | ~~docker.hpcloud.cloud~~ | 域名无法解析（ENOTFOUND） | Mirror Monitor、Mirror Lens、dongyubin | 2026-12-16 16:26 |
| ~~https://docker.kejilion.pro~~ | ~~docker.kejilion.pro~~ | 镜像站或上游异常（HTTP 525） | Mirror Monitor、dongyubin | 2026-12-16 16:26 |
| ~~https://docker.linkedbus.com~~ | ~~链氪镜像-链氪网公益Docker镜像站-Docker-DockerHub国内镜像源加速｜链氪巴士~~ | 域名无法解析（ENOTFOUND） | dongyubin | 2026-12-16 16:26 |
| ~~https://docker.m.ixdev.cn~~ | ~~CNIX Internal~~ | 镜像清单要求鉴权，当前探测点无法匿名拉取 | 土薯 | 2026-12-16 16:26 |
| ~~https://docker.mirrors.aliyun.com~~ | ~~docker.mirrors.aliyun.com~~ | 域名无法解析（ENOTFOUND） | Mirror Monitor | 2026-12-16 16:26 |
| ~~https://docker.mirrors.sjtug.sjtu.edu.cn~~ | ~~上海交大镜像站~~ | TLS 握手失败（ERR_SSL_TLSV1_ALERT_INTERNAL_ERROR） | Mirror Monitor、y0ngb1n Gist、Thanks-Mirror | 2026-12-16 16:26 |
| ~~https://docker.nastool.de~~ | ~~docker.nastool.de~~ | 清单接口返回 HTTP 200，但内容不是 JSON（可能是入口页或失效跳转） | dongyubin | 2026-12-16 16:26 |
| ~~https://docker.nat.tf~~ | ~~docker.nat.tf~~ | 不代理 Docker Hub（library/alpine:latest 返回 404） | Mirror Monitor | 2026-12-16 16:26 |
| ~~https://docker.nju.edu.cn~~ | ~~南京大学镜像站~~ | 请求超时（6000ms） | Mirror Monitor、y0ngb1n Gist | 2026-12-16 16:26 |
| ~~https://docker.rainbond.cc~~ | ~~docker.rainbond.cc~~ | 域名无法解析（ENOTFOUND） | Mirror Monitor、Mirror Lens、dongyubin | 2026-12-16 16:26 |
| ~~https://docker.shaunyang.site~~ | ~~docker.shaunyang.site~~ | 镜像站或上游异常（HTTP 500） | dongyubin | 2026-12-16 16:26 |
| ~~https://docker.udayun.com~~ | ~~docker.udayun.com~~ | 不代理 Docker Hub（library/alpine:latest 返回 404） | dongyubin | 2026-12-16 16:26 |
| ~~https://docker.unsee.tech~~ | ~~docker.unsee.tech~~ | 域名无法解析（ENOTFOUND） | Mirror Monitor、Mirror Lens、dongyubin | 2026-12-16 16:26 |
| ~~https://docker.wanpeng.top~~ | ~~docker.wanpeng.top~~ | 域名无法解析（ENOTFOUND） | dongyubin | 2026-12-16 16:26 |
| ~~https://docker.wget.at~~ | ~~docker.wget.at~~ | 域名无法解析（ENOTFOUND） | dongyubin | 2026-12-16 16:26 |
| ~~https://docker.xiaogenban1993.com~~ | ~~docker.xiaogenban1993.com~~ | 域名无法解析（ENOTFOUND） | dongyubin | 2026-12-16 16:26 |
| ~~https://docker.xn--6oq72ry9d5zx.cn~~ | ~~docker.xn--6oq72ry9d5zx.cn~~ | 域名无法解析（ENOTFOUND） | dongyubin | 2026-12-16 16:26 |
| ~~https://docker.xpg666.xyz~~ | ~~Docker Hub 镜像搜索~~ | 域名无法解析（ENOTFOUND） | dongyubin | 2026-12-16 16:26 |
| ~~https://docker.yomansunter.com~~ | ~~docker.yomansunter.com~~ | 域名无法解析（ENOTFOUND） | dongyubin | 2026-12-16 16:26 |
| ~~https://docker.zhai.cm~~ | ~~docker.zhai.cm~~ | 域名无法解析（ENOTFOUND） | Mirror Monitor、dongyubin | 2026-12-16 16:26 |
| ~~https://dockerhub.icu~~ | ~~dockerhub.icu~~ | 清单接口返回 HTTP 200，但内容不是 JSON（可能是入口页或失效跳转） | Mirror Monitor、dongyubin | 2026-12-16 16:26 |
| ~~https://dockerhub.jobcher.com~~ | ~~dockerhub.jobcher.com~~ | 域名无法解析（ENOTFOUND） | dongyubin | 2026-12-16 16:26 |
| ~~https://dockerhub.websoft9.com~~ | ~~dockerhub.websoft9.com~~ | 域名无法解析（ENOTFOUND） | dongyubin | 2026-12-16 16:26 |
| ~~https://dockerproxy.cn~~ | ~~dockerproxy.cn~~ | 域名无法解析（ENOTFOUND） | Mirror Lens | 2026-12-16 16:26 |
| ~~https://dockerproxy.link~~ | ~~Docker Proxy~~ | 清单接口返回 HTTP 200，但内容不是 JSON（可能是入口页或失效跳转） | 土薯、Mirror Monitor、dongyubin | 2026-12-16 16:26 |
| ~~https://dockerpull.com~~ | ~~dockerpull.com~~ | TLS 证书校验失败（CERT_HAS_EXPIRED） | Mirror Monitor | 2026-12-16 16:26 |
| ~~https://dockerpull.org~~ | ~~Docker Proxy 镜像加速~~ | 不代理 Docker Hub（library/alpine:latest 返回 404） | Mirror Monitor、Mirror Lens、dongyubin | 2026-12-16 16:26 |
| ~~https://doublezonline.cloud~~ | ~~doublezonline.cloud~~ | 域名无法解析（ENOTFOUND） | 土薯、dongyubin | 2026-12-16 16:26 |
| ~~https://func.ink~~ | ~~func.ink~~ | 请求超时（6000ms） | dongyubin | 2026-12-16 16:26 |
| ~~https://ginger20240704.asia~~ | ~~ginger20240704.asia~~ | 域名无法解析（ENOTFOUND） | dongyubin | 2026-12-16 16:26 |
| ~~https://hub-mirror.c.163.com~~ | ~~网易云~~ | 域名无法解析（ENOTFOUND） | y0ngb1n Gist | 2026-12-16 16:26 |
| ~~https://hub.amingg.com~~ | ~~爱铭网络 1~~ | 镜像清单要求鉴权，当前探测点无法匿名拉取 | AnyE 状态页 | 2026-12-16 16:26 |
| ~~https://hub.crdz.gq~~ | ~~hub.crdz.gq~~ | 域名无法解析（ENOTFOUND） | dongyubin | 2026-12-16 16:26 |
| ~~https://hub.geekery.cn~~ | ~~hub.geekery.cn~~ | 域名无法解析（ENOTFOUND） | dongyubin | 2026-12-16 16:26 |
| ~~https://hub.gog.email~~ | ~~hub.gog.email~~ | 域名无法解析（ENOTFOUND） | dongyubin | 2026-12-16 16:26 |
| ~~https://hub.littlediary.cn~~ | ~~hub.littlediary.cn~~ | 域名无法解析（ENOTFOUND） | Mirror Monitor、dongyubin | 2026-12-16 16:26 |
| ~~https://hub.uuuadc.top~~ | ~~hub.uuuadc.top~~ | 不代理 Docker Hub（library/alpine:latest 返回 404） | dongyubin | 2026-12-16 16:26 |
| ~~https://hub.xdark.top~~ | ~~hub.xdark.top~~ | 域名无法解析（ENOTFOUND） | dongyubin | 2026-12-16 16:26 |
| ~~https://hub1.nat.tf~~ | ~~棉花云 1~~ | 镜像站或上游异常（HTTP 502） | AnyE 状态页、Mirror Monitor、Mirror Lens | 2026-12-16 16:26 |
| ~~https://hub2.nat.tf~~ | ~~棉花云 2~~ | 域名无法解析（ENOTFOUND） | AnyE 状态页 | 2026-12-16 16:26 |
| ~~https://hub3.nat.tf~~ | ~~棉花云 3~~ | 镜像站或上游异常（HTTP 502） | AnyE 状态页 | 2026-12-16 16:26 |
| ~~https://hubfast.cn~~ | ~~hubfast.cn~~ | 清单接口返回 HTTP 200，但内容不是 JSON（可能是入口页或失效跳转） | Mirror Monitor | 2026-12-16 16:26 |
| ~~https://leitong.top~~ | ~~leitong.top~~ | 域名无法解析（ENOTFOUND） | dongyubin | 2026-12-16 16:26 |
| ~~https://ligang666.xyz~~ | ~~ligang666.xyz~~ | 域名无法解析（ENOTFOUND） | dongyubin | 2026-12-16 16:26 |
| ~~https://mirror.baidubce.com~~ | ~~百度云~~ | 域名无法解析（ENOTFOUND） | Mirror Monitor、y0ngb1n Gist | 2026-12-16 16:26 |
| ~~https://mirror.houlang.cloud~~ | ~~厚浪镜像 — 高速拉取所有 Docker 镜像 - hlmirror~~ | 获取拉取令牌失败（令牌接口返回 HTTP 401 或非 JSON） | Mirror Monitor、dongyubin | 2026-12-16 16:26 |
| ~~https://mirror.iscas.ac.cn~~ | ~~中科院软件所镜像站~~ | 不代理 Docker Hub（library/alpine:latest 返回 404） | y0ngb1n Gist | 2026-12-16 16:26 |
| ~~https://reg-mirror.qiniu.com~~ | ~~七牛云~~ | 域名无法解析（ENOTFOUND） | Mirror Monitor、y0ngb1n Gist | 2026-12-16 16:26 |
| ~~https://registry.cyou~~ | ~~容器镜像管理中心 - Docker & GitHub~~ | TLS 证书校验失败（ERR_TLS_CERT_ALTNAME_INVALID） | Mirror Monitor、dongyubin | 2026-12-16 16:26 |
| ~~https://registry.docker-cn.com~~ | ~~Docker 中国官方镜像~~ | 请求超时（6000ms） | y0ngb1n Gist | 2026-12-16 16:26 |
| ~~https://registry.dockermirror.com~~ | ~~registry.dockermirror.com~~ | 镜像站或上游异常（HTTP 525） | Mirror Monitor、dongyubin | 2026-12-16 16:26 |
| ~~https://tzq.asia~~ | ~~tzq.asia~~ | 域名无法解析（ENOTFOUND） | dongyubin | 2026-12-16 16:26 |
| ~~https://vipmall.store~~ | ~~vipmall.store~~ | 域名无法解析（ENOTFOUND） | dongyubin | 2026-12-16 16:26 |
| ~~https://xdark.top~~ | ~~xdark.top~~ | 域名无法解析（ENOTFOUND） | 土薯、dongyubin | 2026-12-16 16:26 |

## 判定与更新逻辑

1. 抓取公开清单、状态页和历史镜像列表，合并去重后形成候选池；旧数据中的源即使从上游清单消失，也会继续保留并复测。
2. 每个候选依次请求 `/v2/` 与 `/v2/library/alpine/manifests/latest`；遇到标准 Bearer 挑战时自动换取 token 后重试。
3. 返回 `200` 且是有效 Docker/OCI manifest JSON，标记为 **匿名实测可用**。
4. 未通过拉取，但来源明确标注需登录、仅内网/特定网络，或第三方状态页仍显示在线，标记为 **受限源**，不使用删除线。
5. 其余探测失败项标记为 **已失效**，在表格中加删除线并记录具体原因，例如域名无法解析、连接重置、TLS 错误、超时、限流、404 或返回网页而非 manifest。
6. 定时任务配置为 `02:00 UTC` 的周一至周五，即北京时间工作日 10:00；GitHub Actions 的定时触发可能有少量排队延迟。

## 数据来源

- [AnyE Docker Hub 状态页](https://status.anye.xyz/status/hub)：抓取成功，解析 23 条
- [土薯在线工具镜像源列表](https://toolshu.com/docker-mirror)：抓取成功，解析 13 条
- [mcwlgzs/docker-mirror-monitor 候选池](https://raw.githubusercontent.com/mcwlgzs/docker-mirror-monitor/master/mirror_candidates.php)：抓取成功，解析 45 条
- [zggnh12345/mirror-lens 内置源](https://raw.githubusercontent.com/zggnh12345/mirror-lens/main/internal/discover/seed.go)：抓取成功，解析 15 条
- [dongyubin/DockerHub](https://raw.githubusercontent.com/dongyubin/DockerHub/main/README.md)：抓取成功，解析 127 条
- [y0ngb1n 国内 Docker Hub 加速器 Gist](https://gist.githubusercontent.com/y0ngb1n/7e8f16af3242c7815e7ca2f0833d3ea6/raw/docker-registry-mirrors.md)：抓取成功，解析 24 条
- [DaoCloud/public-image-mirror](https://raw.githubusercontent.com/DaoCloud/public-image-mirror/main/README.md)：抓取成功，解析 1 条
- [kubesre/docker-registry-mirrors](https://raw.githubusercontent.com/kubesre/docker-registry-mirrors/main/README.md)：抓取成功，解析 1 条
- [eryajf/Thanks-Mirror](https://raw.githubusercontent.com/eryajf/Thanks-Mirror/main/README.md)：抓取成功，解析 6 条

## 本地运行

```bash
npm test
npm run update
```

更新脚本使用 Node.js 20+ 内置 `fetch`，无第三方依赖。数据保存在 [`data/mirrors.json`](data/mirrors.json)，页面由同一份数据自动生成。

## License

MIT
