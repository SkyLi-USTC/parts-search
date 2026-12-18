# 材料选型助手 · 安装与接入

本机安装一次后，同一 Windows 用户下的多个智能体可以共用 Edge 扩展和渠道配置。每个客户端通过 `stdio` 启动自己的 MCP 服务进程。已经装好助手的用户可以直接跳到[接入本地 MCP 客户端](#接入本地-mcp-客户端)。

## 首次安装

准备 Windows 10 或 11、Microsoft Edge、[Node.js 20 或更高版本](https://nodejs.org/) 和 Windows 自带的 .NET Framework 编译器。发布包已包含运行依赖，无需执行 `npm install`。

> **2.4.3 安装器依赖**　`Install.cmd`、`Check.cmd` 和 `Uninstall.cmd` 使用 `codex.exe mcp` 管理默认客户端的注册信息。请先在终端运行 `codex.exe mcp --help` 确认命令可用。完成安装后，其他客户端可以直接通过 Node.js 启动服务。单独添加下面的 JSON 配置无法替代首次安装所需的 Edge 本机通信注册。

1. 从 [Releases](https://github.com/SkyLi-USTC/parts-search/releases/latest) 下载 `parts-search-v版本号.zip`，完整解压到固定目录。保留解压文件，便于自检和卸载。
2. 双击 `Install.cmd`。它将校验文件、安装选型技能、为当前用户编译和注册本机通信程序，并注册默认 MCP 服务。
3. 在常用的 Edge 配置文件中打开 `edge://extensions/`，开启“开发人员模式”，点击“加载解压缩的扩展”。选择安装器打印的目录，确认目录中有 `manifest.json`。
4. 固定扩展并运行 `Check.cmd`，核对技能、MCP 和 Edge 扩展的版本。扩展显示 `ON` 说明本机通信正常。各站账号需在 Edge 中分别登录。

## 接入本地 MCP 客户端

客户端需要能在运行 Edge 的同一台 Windows 电脑上以同一用户身份启动本地进程。仅接受远程 HTTP 地址的客户端不能直接使用这套配置。

在客户端的 MCP 设置中添加一个服务。默认安装器已注册过的客户端无需重复添加。

| 字段 | 设置 |
| --- | --- |
| 服务名 | `parts-search` |
| 传输方式 | `stdio` |
| 启动命令 | `node`，或 `node.exe` 的绝对路径 |
| 参数 | 一个参数，指向解压目录中的 `scripts/server.mjs`，请使用绝对路径 |

例如，解压后目录为 `D:\Tools\parts-search`，客户端使用 `mcpServers` 作为配置根键时，可合并以下内容。

```json
{
  "mcpServers": {
    "parts-search": {
      "type": "stdio",
      "command": "node",
      "args": ["D:/Tools/parts-search/scripts/server.mjs"]
    }
  }
}
```

如果客户端要求根键为 `servers`，请按其配置格式调整。不要覆盖已有服务。若客户端支持加载技能，可按其技能目录规则加载 [SKILL.md](../SKILL.md)，并保留相对路径对应的脚本和参考文件。只支持 MCP 的客户端也可直接调用工具。

## 验证连接

保存配置，重新加载客户端的 MCP 服务或新建会话。可以依次向智能体发送以下指令。

1. “调用 `check_parts_edge`，报告 Edge 连接状态和三个组件的版本。” 预期返回 `status: ok` 和 `aligned: true`。
2. “调用 `get_parts_priorities`，查看标准件的渠道顺序。” 这一步只读本机设置。
3. “在嘉立创 FA 搜索直线轴承，打开一款商品并给出型号和详情链接。” 这一步会访问商城。

若客户端无法启动服务，在解压目录打开 PowerShell，分别运行 `node -v` 和 `node scripts/read.mjs ping`。命令行可用但客户端无法连接时，检查 Node.js 和服务入口的绝对路径。若多个客户端同时请求时返回 `busy`，请等前一项完成后再试。

登录检查默认关闭自动刷新。点扩展中单个网站的状态可复查该站。工具返回 `login`、`verification` 或 `check_tab` 时，请查看对应 Edge 标签页，按提示完成登录或验证后再继续。面板检查不会主动向聊天推送通知。

## 升级与卸载

- **升级**　完整解压新版，运行 `Install.cmd`，在 Edge 重新加载扩展。若客户端手动配置了旧版路径，请将参数改为新版入口并重启服务，再核对版本。
- **卸载**　在手动接入的客户端移除 `parts-search` 配置，在 Edge 移除扩展，随后运行 `Uninstall.cmd`。个人渠道优先级会保留。
- **更多说明**　发布包中的 `安装指南.html` 列出了默认目录、本机通信权限和常见故障处理方法。
