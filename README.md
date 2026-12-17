# dsh-deai — 去前端 UI「AI 味」插件

一个 DeepSeek Harness (DSH) 插件，专门消除 vibe coding 时 AI 生成的前端 UI 里那股「AI 味」——过量的说明文字、空洞的占位符、千篇一律的渐变紫、无处不在的 emoji、可疑的 `<blink>` 式营销腔，以及「这是个示例」式的样板废话。

## 它能做什么

插件通过两层机制工作：

1. **System Prompt 注入**：把一套「反 AI 味」的 UI 写作规范注入到每个会话，让模型在生成前端代码时主动规避 AI 味信号。
2. **两个工具**：`deai_scan`（扫描一段 HTML/CSS/JS/TSX，逐条列出命中的 AI 味信号）和 `deai_fix`（对命中的代码做去 AI 味重写）。

## AI 味信号（`rules.json`）

内置 6 大类 30+ 条可识别信号，示例：

| 类别 | 示例信号 |
|------|----------|
| 说明文字过多 | 「这是一个...」「点击这里...」「欢迎使用...」 |
| 空洞占位符 | `Lorem ipsum`、`TODO: 写点东西`、`这里放内容` |
| 渐变紫/通用配色 | `linear-gradient(135deg, #667eea, #764ba2)` |
| emoji 滥用 | 标题/按钮里的 🚀✨🎉💡 |
| 营销腔 | 「革命性」「颠覆」「业界领先」「赋能」 |
| 样板废话 | 「示例」「demo」「example」堆砌 |

## 配置

设置面板（`dsh-deai` 命名空间）：

- `severityThreshold`：扫描时报告的最低严重级别（`info` / `warn` / `error`，默认 `info`）。
- `autoInjectSpec`：是否自动注入系统提示（默认 `true`）。

## 工具

### `deai_scan`

参数：`code`（要扫描的代码文本）、`language`（可选，html/css/js/tsx）。

返回：命中的信号列表，每条含类别、严重级别、说明、建议。

### `deai_fix`

参数：`code`（要修复的代码）、`signals`（可选，指定要修的信号 id）。

返回：去 AI 味后的重写代码 + 修改点说明。

## 安装

从 dsh-market 安装，或本地：

```
dsh plugin install ./dsh-deai
```

## 许可证

MIT
