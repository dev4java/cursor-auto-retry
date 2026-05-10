# Cursor Auto Retry

[English](#english) | [中文](#中文)

---

## English

Automatically detects when Cursor Agent gets stuck (showing "taking longer than expected" or similar messages) and **retries the last message without any user intervention**.

### How It Works

```
Cursor shows a stuck message
        ↓
Plugin scans the Cursor window every 3 seconds
        ↓
Keyword detected and persists for 10 seconds
        ↓
Auto recovery: stop request → clear input → paste last message → submit
        ↓
Keeps monitoring, up to 3 retries (configurable)
```

### Detected Keywords

| Keyword | Scenario |
|---------|----------|
| `taking longer than expected` | Agent request timeout |
| `This is taking longer` | Variant of the above |
| `Request timed out` | Network timeout |
| `Planning next moves` | Agent stuck in planning phase |

### Installation

**From source:**

```bash
git clone https://github.com/dev4java/cursor-auto-retry
cd cursor-auto-retry
npm install
npx vsce package --no-dependencies
cursor --install-extension cursor-auto-retry-0.1.0.vsix
```

**From VSIX:** Press `Cmd+Shift+P` → `Extensions: Install from VSIX` → select the `.vsix` file.

### First-Time Setup: Accessibility Permission

The plugin uses the macOS Accessibility API to scan the Cursor window. **One-time authorization required:**

1. Plugin will prompt on first activation — click "Open System Settings"
2. Go to System Settings → Privacy & Security → Accessibility
3. Find **Cursor** in the list and enable it

> Permission is used **only** to read Cursor window text. No other apps are accessed.

### Configuration

Search `cursorAutoRetry` in VSCode settings:

| Setting | Default | Description |
|---------|---------|-------------|
| `enabled` | `true` | Enable/disable auto detection |
| `timeoutSeconds` | `90` | Timeout threshold (seconds) |
| `maxRetries` | `3` | Maximum retry attempts |
| `retryDelay` | `2000` | Delay before retry (ms) |
| `autoOpenNewChat` | `false` | Open new chat on retry |
| `showNotifications` | `true` | Show retry notifications |

### Manual Retry

Press `Cmd+Shift+R` at any time to immediately retry the last message.

### Privacy

- All processing is **local only** — no data is sent to any server
- Message content is stored in memory only for retry purposes, cleared when plugin is deactivated
- Accessibility permission is used solely to read Cursor window UI text

### Requirements

- macOS (requires osascript / Accessibility API)
- Cursor editor
- Node.js 18+ (build only)

---

## 中文

自动检测 Cursor Agent 卡住状态（出现 "taking longer than expected" 等提示），**全自动重试上一条消息，无需用户干预**。

### 工作原理

```
Cursor 显示卡住提示
        ↓
插件每 3 秒扫描一次 Cursor 窗口文字
        ↓
检测到关键字，持续 10 秒仍未消失
        ↓
自动恢复：停止请求 → 清空输入框 → 粘贴上条消息 → 回车重发
        ↓
继续监控，最多重试 3 次（可配置）
```

### 检测关键字

| 关键字 | 场景 |
|--------|------|
| `taking longer than expected` | Agent 请求超时 |
| `This is taking longer` | 同上变体 |
| `Request timed out` | 网络超时 |
| `Planning next moves` | Agent 卡在规划阶段 |

### 安装

**从源码构建：**

```bash
git clone https://github.com/dev4java/cursor-auto-retry
cd cursor-auto-retry
npm install
npx vsce package --no-dependencies
cursor --install-extension cursor-auto-retry-0.1.0.vsix
```

**直接安装 VSIX：** 在 Cursor 中按 `Cmd+Shift+P` → `Extensions: Install from VSIX` → 选择 `.vsix` 文件。

### 首次使用：授权辅助功能

插件使用 macOS Accessibility API 扫描 Cursor 窗口文字，**需要一次性授权**：

1. 插件激活时会弹出提示，点击「打开系统设置」
2. 系统设置 → 隐私与安全性 → 辅助功能
3. 在列表中找到 **Cursor**，勾选启用

> 辅助功能权限**仅用于**读取 Cursor 窗口界面文字，不会访问其他应用。

### 配置项

在 VSCode 设置中搜索 `cursorAutoRetry`：

| 配置项 | 默认值 | 说明 |
|--------|--------|------|
| `enabled` | `true` | 是否启用自动检测 |
| `timeoutSeconds` | `90` | 超时阈值（秒） |
| `maxRetries` | `3` | 最大重试次数 |
| `retryDelay` | `2000` | 重试前等待毫秒 |
| `autoOpenNewChat` | `false` | 重试时是否开新 Chat |
| `showNotifications` | `true` | 是否显示通知 |

### 手动重试

随时按 `Cmd+Shift+R` 立即重试上一条消息。

### 隐私说明

- 所有处理均在**本地**完成，不向任何服务器发送数据
- 消息内容仅存于内存，用于重试，插件关闭后自动清除
- 辅助功能权限仅用于读取 Cursor 窗口界面文字

### 系统要求

- macOS（依赖 osascript / Accessibility API）
- Cursor 编辑器
- Node.js 18+（仅构建时需要）
