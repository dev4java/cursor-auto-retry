# Cursor Auto Retry

[English](#english) | [中文](#中文)

---

## English

Automatically retries the last message when Cursor Agent gets stuck (taking too long without responding), with **zero screen recording or OCR permissions required**.

### How It Works

```
User presses Cmd+Shift+Enter to send a message
        ↓
Plugin records the message and starts a countdown timer
        ↓
Timer expires without a new message being sent
        ↓
Auto recovery: stop request → clear input → retype message → submit
        ↓
Timer restarts; up to 3 retries (configurable)
```

### Usage

| Action | How |
|--------|-----|
| Send + start monitoring | **`Cmd+Shift+Enter`** (instead of Enter) |
| Manually retry right now | **`Cmd+Shift+R`** |
| Open menu | Click the status bar item |

> Use `Cmd+Shift+Enter` when you want the plugin to monitor the message. Regular `Enter` works as normal — the plugin just won't track those messages.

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

### Permissions

This plugin uses macOS Accessibility API **only when executing a retry** (to simulate keystrokes in Cursor). It does **not** require Screen Recording permission and does **not** poll or scan the screen.

> One-time setup: System Settings → Privacy & Security → Accessibility → enable **Cursor**

### Configuration

Search `cursorAutoRetry` in VSCode settings:

| Setting | Default | Description |
|---------|---------|-------------|
| `enabled` | `true` | Enable/disable auto retry |
| `timeoutSeconds` | `90` | Seconds to wait before retrying (30–300) |
| `maxRetries` | `3` | Maximum retry attempts |
| `showNotifications` | `true` | Show retry notifications |

### Privacy

- All processing is **local only** — no data is sent to any server
- Message content is stored in memory only for retry purposes, cleared on deactivation
- Accessibility permission is used solely to send keystrokes to Cursor during retry

### Requirements

- macOS (requires osascript / Accessibility API for retry actions)
- Cursor editor
- Node.js 18+ (build only)

---

## 中文

当 Cursor Agent 长时间无响应时，自动重试上一条消息。**不需要录屏权限，不需要截图，不轮询屏幕。**

### 工作原理

```
用户按 Cmd+Shift+Enter 发送消息
        ↓
插件记录消息内容，启动倒计时
        ↓
倒计时结束前未发出新消息（说明 Cursor 卡住了）
        ↓
自动恢复：停止请求 → 清空输入框 → 重新输入消息 → 回车发送
        ↓
计时器重启，最多重试 3 次（可配置）
```

### 使用方式

| 操作 | 方式 |
|------|------|
| 发送消息并开始监控 | **`Cmd+Shift+Enter`**（代替普通 Enter） |
| 立即手动重试 | **`Cmd+Shift+R`** |
| 打开操作菜单 | 点击状态栏图标 |

> 需要监控的消息用 `Cmd+Shift+Enter` 发送。普通 `Enter` 照常使用，插件不会追踪这些消息。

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

### 权限说明

插件**仅在执行重试操作时**使用 macOS 辅助功能权限（用于向 Cursor 模拟按键输入）。**不需要录屏权限**，**不截图**，**不轮询屏幕**。

> 首次使用需一次性授权：系统设置 → 隐私与安全性 → 辅助功能 → 启用 **Cursor**

### 配置项

在 VSCode 设置中搜索 `cursorAutoRetry`：

| 配置项 | 默认值 | 说明 |
|--------|--------|------|
| `enabled` | `true` | 是否启用自动重试 |
| `timeoutSeconds` | `90` | 超时秒数，超时后触发重试（30–300） |
| `maxRetries` | `3` | 最大重试次数 |
| `showNotifications` | `true` | 是否显示重试通知 |

### 隐私说明

- 所有处理均在**本地**完成，不向任何服务器发送数据
- 消息内容仅存于内存用于重试，插件停用后自动清除
- 辅助功能权限仅用于重试时向 Cursor 发送模拟按键

### 系统要求

- macOS（重试操作依赖 osascript / Accessibility API）
- Cursor 编辑器
- Node.js 18+（仅构建时需要）
