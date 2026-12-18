# parts-search · 材料选型助手

让智能体在你常用的 Edge 浏览器里搜索零部件、核对价格和技术参数，按需获取图纸与 CAD 模型。常规检索在后台完成，不占用鼠标或键盘。

本项目提供本地 MCP 服务、Edge 扩展和选型技能。支持通过标准 `stdio` 接口连接同一台 Windows 电脑上的 MCP 客户端。

**[下载安装包](https://github.com/SkyLi-USTC/parts-search/releases/latest) · [安装与接入指南](docs/installation.md) · [反馈问题](https://github.com/SkyLi-USTC/parts-search/issues)**

## 可以怎么用

| 任务 | 给智能体的示例指令 |
| --- | --- |
| 按型号选型 | 在嘉立创 FA 找欧标 2020 铝型材，核对槽宽和截面，给出型号和官方图纸。 |
| 核对参数 | 找一台 24 V 直流输入、4 到 6 口的千兆 PoE 交换机。区分供电口和上联口，标出输入电压的依据。 |
| 寻找加工厂 | 在淘宝和 1688 找一家能按图切割、钢化和镀膜的玻璃厂，区分商品标价和打样报价。 |
| 下载模型 | 在米思米确认 HFS5-2020-1000 的完整型号，下载 STEP 并核对长度。 |

## 快速开始

1. **首次安装**　查看[安装要求](docs/installation.md#首次安装)，从 [Releases](https://github.com/SkyLi-USTC/parts-search/releases/latest) 下载并解压安装包。运行 `Install.cmd`，按提示在 Edge 加载扩展。当前安装器有额外的命令行依赖。
2. **接入智能体**　如果已完成本机安装，可直接在其他支持本地 `stdio` 的客户端中添加 `parts-search`。启动命令为 `node`，参数为 `scripts/server.mjs` 的绝对路径。参见[配置示例](docs/installation.md#接入本地-mcp-客户端)。
3. **验证连接**　让智能体调用 `check_parts_edge`。确认服务连通后，在扩展面板中设置渠道顺序，按需检查各站登录状态。

## 站点和优先级

| 代码 | 渠道 | 用途 |
| --- | --- | --- |
| JLC | 嘉立创 FA | 系列选型、具体型号、规格书和官方 CAD 下载请求 |
| MSM | 米思米中国 | 型号配置、规格参数和官方 CAD 下载请求 |
| TB | 淘宝、天猫 | 商品检索、款式选项、价格和参数图 |
| 1688 | 阿里巴巴 | 供应商商品、起订量和阶梯价 |
| JD | 京东 | 电子产品、计算机配件和规格核对 |

默认只预置“标准件”品类，顺序为 JLC → MSM → TB → 1688 → JD。可以在面板新增品类、勾选或移动渠道，点“保存顺序”后下次检索生效。明确指定商城时优先使用指定商城。淘宝和天猫共用搜索顺序，分别显示登录状态。

![材料选型助手的登录状态和渠道优先级面板，使用模拟数据](docs/popup.png)

*截图使用模拟数据。自动检查默认关闭。点击站点右侧的状态只检查该站，悬停查看依据和时间。启用自动检查后，打开面板时只检查尚未检查或未确认的站点。*

## 使用边界

- 扩展通过 `scripting` 与 `nativeMessaging` 工作。网站范围见 [扩展权限清单](assets/edge-extension/manifest.json)。它优先复用匹配页面，必要时新建后台标签页。登录、验证码和安全验证需要由用户完成。
- 搜索词会发送给目标商城，提取的商品信息会返回发起请求的客户端。请避免在关键词里填写客户名称、内部项目代号或其他敏感信息。扩展不导出 Cookie、浏览器登录档案或密码。本机通信使用当前 Windows 用户的命名管道，同一账户下的其他程序也可能调用。
- 登录提示是上次观察到的网页状态，页面结构变化可能造成误判。价格和库存以商家页面为准，询价类商品需核实计价单位、批量和规格。助手不加购、不下单、不支付。
- CAD 下载依赖厂商支持的型号、格式和账户权限。发出下载请求后仍需核对实际文件及尺寸。参见 [嘉立创 FA 选型](references/jlcfa.md) 和 [技能说明](SKILL.md)。

## 常用命令

在解压后的 `parts-search` 目录中运行。前两条命令不访问商城，最后一条只请求“标准件”中的第一渠道。

```powershell
node scripts/read.mjs ping
node scripts/priority.mjs list
node scripts/priority.mjs search "标准件" "直线轴承" --rank 1
```

升级和卸载均保留个人渠道配置。操作步骤见[升级与卸载](docs/installation.md#升级与卸载)。

## 开发与发布

`SKILL.md` 定义技能工作流，`scripts/server.mjs` 为 MCP 入口，`assets/edge-extension` 包含扩展，`assets/*.cs*` 包含 Windows 本机程序源文件。仓库保留运行时依赖和许可声明，方便离线安装。

```powershell
node scripts/version.cjs
node --test tests
python -X utf8 tools/release.py
```

使用 Node.js 20+ 和 Python 3.10+。测试使用模拟页面状态，不会打开商城。发布新版本时先修改 `VERSION`，再执行打包命令。打包器同步各组件版本，核验 MCP 握手，更新校验清单和升级记录，并将 ZIP 和 SHA-256 摘要写入 `dist/`。构建后请审阅生成的变更。

## 许可与致谢

本项目新增代码采用 [MIT 许可](LICENSE)。保留 [上游淘宝 MCP 项目的 MIT 声明](references/upstream-LICENSE.txt)、[MCP 及相关依赖许可](references/third-party.txt) 和 [Playwright 许可](assets/pw/LICENSE)、[NOTICE](assets/pw/NOTICE) 及 [第三方声明](assets/pw/ThirdPartyNotices.txt)。第三方组件按各自许可分发。项目与所列商城无官方隶属关系。
