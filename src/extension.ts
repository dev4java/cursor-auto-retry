import * as vscode from 'vscode';
import { AutoDetector } from './autoDetector';
import { StatusBarManager } from './statusBar';
import { MonitorState } from './types';
import { readChatInputContent, pressEnterInChat as pressEnter } from './accessibility';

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

  detector.onDetected(() => statusBar.update(MonitorState.Retrying, null));
  detector.onRetryComplete(() => statusBar.update(MonitorState.Waiting, null));

  // ─── Cmd+Shift+Enter：读取输入框内容、启动计时器、提交消息 ────
  context.subscriptions.push(
    vscode.commands.registerCommand('cursorAutoRetry.sendAndMonitor', async () => {
      // 读取 Chat 输入框当前内容
      const content = await readChatInputContent();

      if (content?.trim()) {
        detector.setCurrentMessage(content.trim());
        statusBar.update(MonitorState.Waiting, null);
        console.log(`[CursorAutoRetry] 已记录消息，开始计时: "${content.substring(0, 50)}..."`);
      } else {
        // 读不到内容时，提示用户确认是否继续
        const go = await vscode.window.showWarningMessage(
          'Cursor Auto Retry 未能读取输入框内容（可能需要辅助功能权限），是否仍然发送？',
          '发送', '取消'
        );
        if (go !== '发送') return;
      }

      // 提交消息（依次尝试 Cursor 内部命令）
      const submitCommands = [
        'cursor.chat.submitMessage',
        'workbench.action.chat.submit',
        'aichat.submit',
      ];
      for (const cmd of submitCommands) {
        try {
          await vscode.commands.executeCommand(cmd);
          return;
        } catch { /* try next */ }
      }

      // 所有命令都失败时，用 Enter 键兜底
      await pressEnter();
    })
  );

  // ─── 手动立即重试 ─────────────────────────────────────────────
  context.subscriptions.push(
    vscode.commands.registerCommand('cursorAutoRetry.retryNow', async () => {
      await detector.triggerAutoRetry();
    })
  );

  // ─── 启用 / 禁用 ──────────────────────────────────────────────
  context.subscriptions.push(
    vscode.commands.registerCommand('cursorAutoRetry.enable', () => {
      detector.start();
      statusBar.update(MonitorState.Idle, null);
      vscode.window.showInformationMessage('Cursor Auto Retry: 自动重试已启用');
    })
  );

  context.subscriptions.push(
    vscode.commands.registerCommand('cursorAutoRetry.disable', () => {
      detector.stop();
      statusBar.update(MonitorState.Disabled, null);
      vscode.window.showInformationMessage('Cursor Auto Retry: 自动重试已禁用');
    })
  );

  // ─── 状态栏菜单 ───────────────────────────────────────────────
  context.subscriptions.push(
    vscode.commands.registerCommand('cursorAutoRetry.showMenu', async () => {
      const items: vscode.QuickPickItem[] = [
        {
          label: '$(refresh) 立即重试上一条消息',
          description: '无需等待超时，立即执行重试',
        },
        {
          label: '$(check) 启用自动重试',
        },
        {
          label: '$(circle-slash) 禁用自动重试',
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

  // ─── 配置变更 ─────────────────────────────────────────────────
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

  const enabled = vscode.workspace.getConfiguration('cursorAutoRetry').get<boolean>('enabled', true);
  if (enabled) {
    detector.start();
    statusBar.update(MonitorState.Idle, null);
  } else {
    statusBar.update(MonitorState.Disabled, null);
  }

  const timeoutSecs = vscode.workspace.getConfiguration('cursorAutoRetry').get<number>('timeoutSeconds', 90);
  vscode.window.showInformationMessage(
    `Cursor Auto Retry 已启动，超时阈值 ${timeoutSecs}s`
  );
}

export function deactivate(): void {
  console.log('[CursorAutoRetry] 插件已停用');
}
