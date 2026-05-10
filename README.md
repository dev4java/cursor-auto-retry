# Cursor Auto Retry

自动检测 Cursor Agent 卡住（出现 "taking longer than expected" 等提示），并**全自动**重试上一条消息，无需用户干预。

## 工作原理

```
Cursor 显示卡住提示
      ↓
插件每 3 秒扫描一次 Cursor 窗口文字
      ↓
检测到关键字，持续 10 秒仍未消失
      ↓
自动执行：停止请求 → 清空输入框 → 粘贴上条消息 → 回车重发
      ↓
继续监控，最多重试 3 次（可配置）
```

## 检测关键字

| 关键字 | 场景 |
|--------|------|
| `taking longer than expected` | Agent 请求超时 |
| `This is taking longer` | 同上变体 |
| `Request timed out` | 网络超时 |
| `Planning next moves` | Agent 卡在规划阶段 |

## 安装

### 从源码构建

```bash
git clone https://github.com/YOUR_USERNAME/cursor-auto-retry
cd cursor-auto-retry
npm install
npx vsce package --no-dependencies
cursor --install-extension cursor-auto-retry-0.1.0.vsix
```

### 直接安装 .vsix

在 Cursor 中按 `Cmd+Shift+P` → `Extensions: Install from VSIX` → 选择 `.vsix` 文件。

## 首次使用：授权辅助功能

插件使用 macOS Accessibility API 扫描 Cursor 窗口文字，**需要一次性授权**：

1. 插件激活时会弹出提示，点击「打开系统设置」
2. 系统设置 → 隐私与安全性 → 辅助功能
3. 在列表中找到 **Cursor**，勾选启用

> 授权仅用于读取 Cursor 窗口界面文字，**不会读取任何其他应用内容**。

## 配置项

在 VSCode 设置中搜索 `cursorAutoRetry`：

| 配置项 | 默认值 | 说明 |
|--------|--------|------|
| `enabled` | `true` | 是否启用自动检测 |
| `timeoutSeconds` | `90` | 超时阈值（秒） |
| `maxRetries` | `3` | 最大重试次数 |
| `retryDelay` | `2000` | 重试前等待毫秒 |
| `autoOpenNewChat` | `false` | 重试时是否开新 Chat |
| `showNotifications` | `true` | 是否显示通知 |

## 状态栏

右下角显示当前状态，点击可快速访问菜单：

| 图标 | 含义 |
|------|------|
| `✓ Auto Retry` | 监控中，空闲 |
| `⟳ 等待响应...` | 等待 Agent 响应 |
| `⚠ 检测到超时!` | 触发重试中 |
| `⊘ 已禁用` | 监控已禁用 |

## 手动重试

随时按 `Cmd+Shift+R` 立即重试上一条消息，无需等待自动检测。

## 隐私说明

- 所有处理均在**本地**完成，不向任何服务器发送数据
- 消息内容仅存于内存，用于重试，插件关闭后自动清除
- 辅助功能权限仅用于读取 Cursor 窗口界面文字

## 系统要求

- macOS（依赖 osascript/Accessibility API）
- Cursor 编辑器
- Node.js 18+（仅构建时需要）
