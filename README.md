# parts-search · 材料选型助手

在 Windows 上用 Codex 搜索零部件、核对商品参数，按需获取图纸和 CAD 模型。助手通过本机 MCP 服务和 Edge 扩展，在日常使用的浏览器里读取商城页面。常规搜索在后台进行，不占用鼠标或键盘。

**[下载安装包](https://github.com/SkyLi-USTC/parts-search/releases/latest) · [安装指南](安装指南.html) · [反馈问题](https://github.com/SkyLi-USTC/parts-search/issues)**

## 可以怎么用

| 任务 | 发给 Codex 的示例 |
| --- | --- |
| 按型号选型 | 在嘉立创 FA 找欧标 2020 铝型材，核对槽宽和截面，给出型号和官方图纸。 |
| 核对参数 | 找一台 24 V 直流输入、4 到 6 口的千兆 PoE 交换机。区分供电口和上联口，标出输入电压的依据。 |
| 寻找加工厂 | 在淘宝和 1688 找一家能按图切割、钢化和镀膜的玻璃厂，区分商品标价和打样报价。 |
| 下载模型 | 在米思米确认 HFS5-2020-1000 的完整型号，下载 STEP 并核对长度。 |

## 安装

需要 Windows 10 或 11、Microsoft Edge、[Node.js](https://nodejs.org/) 20 或更高版本、能运行 `codex.exe mcp` 的 Codex，以及 Windows 自带的 .NET Framework 编译器。发布包已带运行依赖，无需运行 `npm install`。

1. 在 [Releases](https://github.com/SkyLi-USTC/parts-search/releases/latest) 选择 `parts-search-v版本号.zip`，完整解压，双击 `Install.cmd`。安装器校验文件，安装技能和 MCP，并为当前 Windows 用户编译和注册本机通信程序。
2. 在常用的 Edge 配置文件中打开 `edge://extensions/`，开启开发人员模式，选择“加载解压缩的扩展”。选择安装器打印的目录，确保其中有 `manifest.json`。新安装通常位于 `%LOCALAPPDATA%\CodexTools\parts-search\assets\edge-extension`。
3. 固定扩展，运行 `Check.cmd`。确认技能、MCP 和扩展版本一致，再新建 Codex 会话。`ON` 表示本机通信已连接。各站登录状态需单独查看。
4. 打开扩展，按需设置品类和渠道顺序。保留解压文件夹，可在本地打开 `安装指南.html` 查看升级、排错和卸载说明。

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
- 搜索词会发送给目标商城，提取的商品信息会返回 Codex。请避免在关键词里填写客户名称、内部项目代号或其他敏感信息。扩展不导出 Cookie、浏览器登录档案或密码。本机通信使用当前 Windows 用户的命名管道，同一账户下的其他程序也可能调用。
- 登录提示是上次观察到的网页状态，页面结构变化可能造成误判。价格和库存以商家页面为准，询价类商品需核实计价单位、批量和规格。助手不加购、不下单、不支付。
- CAD 下载依赖厂商支持的型号、格式和账户权限。发出下载请求后仍需核对实际文件及尺寸。参见 [嘉立创 FA 选型](references/jlcfa.md) 和 [技能说明](SKILL.md)。

## 常用命令

在解压后的 `parts-search` 目录中运行。前两条命令不访问商城，最后一条只请求“标准件”中的第一渠道。

```powershell
node scripts/read.mjs ping
node scripts/priority.mjs list
node scripts/priority.mjs search "标准件" "直线轴承" --rank 1
```

已有用户可解压新版本后运行 `Install.cmd`，在 Edge 重新加载原扩展，再运行 `Check.cmd`。使用 `Uninstall.cmd` 卸载本机组件，在 Edge 中手动移除扩展。个人优先级保存在 `%USERPROFILE%\.codex\parts-search\priorities.json`，自定义了 `CODEX_HOME` 时以该目录为准。升级和卸载保留这份配置。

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
