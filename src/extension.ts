import * as vscode from 'vscode';
import { AutoDetector } from './autoDetector';
import { StatusBarManager } from './statusBar';
import { MonitorState } from './types';
import { readChatInputContent } from './accessibility';

let detector: AutoDetector;
let statusBar: StatusBarManager;

export function activate(context: vscode.ExtensionContext): void {
  console.log('[CursorAutoRetry] 插件已激活');

  const getTimeoutMs = () =>
    vscode.workspace.getConfiguration('cursorAutoRetry').get<number>('timeoutSeconds', 90) * 1000;
  const getMaxRetries = () =>
    vscode.workspace.getConfiguration('cursorAutoRetry').get<number>('maxRetries', 3);
  const showNotifications = () =>
    vscode.workspace.getConfiguration('cursorAutoRetry').get<boolean>('showNotifications', true);

  statusBar = new StatusBarManager();
  detector = new AutoDetector(getTimeoutMs, getMaxRetries, showNotifications);

  // 监听检测到超时事件 → 更新状态栏
  detector.onDetected(() => statusBar.update(MonitorState.Retrying, null));
  detector.onRetryComplete(() => statusBar.update(MonitorState.Waiting, null));

  // ─── 关键：拦截 Chat 的 Enter 键，自动记录消息 ────────────────
  // 覆盖 Cursor Chat 提交命令，在提交前静默捕获输入内容
  context.subscriptions.push(
    vscode.commands.registerCommand('cursorAutoRetry.interceptChatSubmit', async () => {
      // 1. 先读取当前 Chat 输入框内容
      const content = await readChatInputContent();
      if (content?.trim()) {
        detector.setCurrentMessage(content.trim());
        console.log(`[CursorAutoRetry] 已记录消息: "${content.substring(0, 50)}..."`);
      }

      // 2. 执行原始提交命令
      const submitCommands = [
        'cursor.chat.submitMessage',
        'workbench.action.chat.submit',
        'aichat.submit',
      ];
      for (const cmd of submitCommands) {
        try {
          await vscode.commands.executeCommand(cmd);
          statusBar.update(MonitorState.Waiting, null);
          return;
        } catch { /* try next */ }
      }
    })
  );

  // ─── 手动触发重试（以防自动检测遗漏）────────────────────────
  context.subscriptions.push(
    vscode.commands.registerCommand('cursorAutoRetry.retryNow', async () => {
      await detector.triggerAutoRetry();
    })
  );

  // ─── 启用 / 禁用 ──────────────────────────────────────────
  context.subscriptions.push(
    vscode.commands.registerCommand('cursorAutoRetry.enable', () => {
      detector.start();
      statusBar.update(MonitorState.Idle, null);
      vscode.window.showInformationMessage('Cursor Auto Retry: 自动检测已启用');
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand('cursorAutoRetry.disable', () => {
      detector.stop();
      statusBar.update(MonitorState.Disabled, null);
      vscode.window.showInformationMessage('Cursor Auto Retry: 自动检测已禁用');
    })
  );

  // ─── 状态栏菜单 ───────────────────────────────────────────
  context.subscriptions.push(
    vscode.commands.registerCommand('cursorAutoRetry.showMenu', async () => {
      const items: vscode.QuickPickItem[] = [
        {
          label: '$(refresh) 立即重试上一条消息',
          description: '无需等待超时，立即执行重试',
        },
        {
          label: '$(check) 启用自动检测',
        },
        {
          label: '$(circle-slash) 禁用自动检测',
        },
        { label: '', kind: vscode.QuickPickItemKind.Separator },
        {
          label: '$(settings-gear) 打开设置',
          description: '调整超时时间、重试次数等',
        },
      ];

      const picked = await vscode.window.showQuickPick(items, {
        title: 'Cursor Auto Retry',
        placeHolder: '选择操作',
      });
      if (!picked) return;

      if (picked.label.includes('立即重试')) {
        await vscode.commands.executeCommand('cursorAutoRetry.retryNow');
      } else if (picked.label.includes('启用')) {
        await vscode.commands.executeCommand('cursorAutoRetry.enable');
      } else if (picked.label.includes('禁用')) {
        await vscode.commands.executeCommand('cursorAutoRetry.disable');
      } else if (picked.label.includes('设置')) {
        await vscode.commands.executeCommand('workbench.action.openSettings', 'cursorAutoRetry');
      }
    })
  );

  // 配置变更
  context.subscriptions.push(
    vscode.workspace.onDidChangeConfiguration((e) => {
      if (!e.affectsConfiguration('cursorAutoRetry')) return;
      const enabled = vscode.workspace.getConfiguration('cursorAutoRetry').get<boolean>('enabled', true);
      if (!enabled) {
        detector.stop();
        statusBar.update(MonitorState.Disabled, null);
      } else {
        detector.start();
        statusBar.update(MonitorState.Idle, null);
      }
    })
  );

  context.subscriptions.push(detector, statusBar);

  // 启动自动检测
  const enabled = vscode.workspace.getConfiguration('cursorAutoRetry').get<boolean>('enabled', true);
  if (enabled) {
    detector.start();
    statusBar.update(MonitorState.Idle, null);
  } else {
    statusBar.update(MonitorState.Disabled, null);
  }

  const timeoutSecs = vscode.workspace.getConfiguration('cursorAutoRetry').get<number>('timeoutSeconds', 90);
  vscode.window.showInformationMessage(
    `Cursor Auto Retry 已启动 🛡️  每 5 秒自动扫描，超时阈值 ${timeoutSecs}s`
  );
}

export function deactivate(): void {
  console.log('[CursorAutoRetry] 插件已停用');
}
