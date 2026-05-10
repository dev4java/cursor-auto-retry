import * as vscode from 'vscode';
import {
  detectTextInCursorWindow,
  clickStopButton,
  typeInChatInput,
  pressEnterInChat,
  checkAccessibilityPermission,
} from './accessibility';

// Cursor 中超时时出现的关键文字（可能有多个变体）
const TIMEOUT_SIGNALS = [
  'Taking longer than expected',
  'taking longer than expected',
  'This is taking longer',
  'Request timed out',
  'Planning next moves',
  'planning next moves',
];

export class AutoDetector implements vscode.Disposable {
  private pollTimer: NodeJS.Timeout | null = null;
  private confirmTimer: NodeJS.Timeout | null = null; // 10秒确认计时器
  private lastMessage: string = '';
  private retryCount: number = 0;
  private isRetrying: boolean = false;
  private hasPermission: boolean = false;
  private detectedAt: number | null = null; // 首次检测到超时信号的时间戳

  private readonly _onDetected = new vscode.EventEmitter<void>();
  private readonly _onRetryComplete = new vscode.EventEmitter<boolean>();
  readonly onDetected = this._onDetected.event;
  readonly onRetryComplete = this._onRetryComplete.event;

  // 检测到信号后等待多少秒再触发重试（防误判）
  private readonly CONFIRM_SECONDS = 10;

  constructor(
    private getTimeoutMs: () => number,
    private getMaxRetries: () => number,
    private showNotifications: () => boolean
  ) {}

  /**
   * 启动后台轮询检测
   */
  start(): void {
    this.hasPermission = checkAccessibilityPermission();

    if (!this.hasPermission) {
      vscode.window
        .showWarningMessage(
          'Cursor Auto Retry 需要辅助功能权限才能自动检测。请在 系统设置 → 隐私与安全 → 辅助功能 中授权 Cursor。',
          '打开系统设置'
        )
        .then((choice) => {
          if (choice === '打开系统设置') {
            vscode.commands.executeCommand(
              'vscode.open',
              vscode.Uri.parse(
                'x-apple.systempreferences:com.apple.preference.security?Privacy_Accessibility'
              )
            );
          }
        });
    }

    this.schedulePoll();
  }

  /**
   * 停止后台轮询
   */
  stop(): void {
    if (this.pollTimer) {
      clearTimeout(this.pollTimer);
      this.pollTimer = null;
    }
    this.cancelConfirmTimer();
  }

  /**
   * 更新当前正在等待响应的消息内容
   */
  setCurrentMessage(msg: string): void {
    this.lastMessage = msg;
    this.retryCount = 0;
  }

  /**
   * 通知已收到响应（重置状态）
   */
  clearCurrentMessage(): void {
    this.lastMessage = '';
    this.retryCount = 0;
    this.isRetrying = false;
    this.detectedAt = null;
    this.cancelConfirmTimer();
  }

  private schedulePoll(): void {
    // 每 3 秒扫描一次（检测更及时）
    this.pollTimer = setTimeout(async () => {
      await this.poll();
      this.schedulePoll();
    }, 3000);
  }

  private async poll(): Promise<void> {
    if (this.isRetrying) {
      return;
    }

    // 检测 Cursor 窗口是否出现超时文字
    let signalFound = false;
    for (const signal of TIMEOUT_SIGNALS) {
      const detected = await detectTextInCursorWindow(signal);
      if (detected) {
        signalFound = true;
        console.log(`[CursorAutoRetry] 检测到超时信号: "${signal}"`);
        break;
      }
    }

    if (signalFound) {
      if (this.detectedAt === null) {
        // 第一次检测到，记录时间，启动确认计时器
        this.detectedAt = Date.now();
        console.log(`[CursorAutoRetry] 首次检测到，等待 ${this.CONFIRM_SECONDS}s 确认...`);
        this.startConfirmTimer();
      }
      // 否则继续等待确认计时器触发
    } else {
      // 信号消失（Cursor 自己恢复了），取消确认计时器
      if (this.detectedAt !== null) {
        console.log('[CursorAutoRetry] 超时信号消失，已自动恢复，取消重试');
        this.detectedAt = null;
        this.cancelConfirmTimer();
      }
    }
  }

  /**
   * 启动 10 秒确认计时器
   * 如果信号持续存在 10 秒，则触发自动重试
   */
  private startConfirmTimer(): void {
    this.cancelConfirmTimer();
    this.confirmTimer = setTimeout(async () => {
      // 二次确认：信号还在吗？
      let stillPresent = false;
      for (const signal of TIMEOUT_SIGNALS) {
        if (await detectTextInCursorWindow(signal)) {
          stillPresent = true;
          break;
        }
      }

      if (stillPresent && !this.isRetrying) {
        console.log(`[CursorAutoRetry] 信号持续 ${this.CONFIRM_SECONDS}s，触发自动重试`);
        this._onDetected.fire();
        this.detectedAt = null;
        await this.triggerAutoRetry();
      } else {
        this.detectedAt = null;
      }
    }, this.CONFIRM_SECONDS * 1000);
  }

  private cancelConfirmTimer(): void {
    if (this.confirmTimer) {
      clearTimeout(this.confirmTimer);
      this.confirmTimer = null;
    }
  }

  /**
   * 执行自动重试
   */
  async triggerAutoRetry(): Promise<void> {
    if (!this.lastMessage) {
      return;
    }

    if (this.retryCount >= this.getMaxRetries()) {
      if (this.showNotifications()) {
        vscode.window.showWarningMessage(
          `Cursor Auto Retry: 已达最大重试次数 (${this.getMaxRetries()})，请手动处理`
        );
      }
      this.clearCurrentMessage();
      return;
    }

    this.isRetrying = true;
    this.retryCount++;

    if (this.showNotifications()) {
      vscode.window.showInformationMessage(
        `Cursor Auto Retry: 检测到 "taking longer than expected"，正在自动重试 (第 ${this.retryCount} 次)...`
      );
    }

    try {
      // Step 1: 停止当前生成（按 Escape）
      await clickStopButton();
      await sleep(800);

      // Step 2: 激活 Cursor 并聚焦 Chat 输入框
      const focused = await this.focusChatViaVSCode();
      await sleep(600);

      if (!focused) {
        // 如果 VSCode 命令失败，尝试用 osascript 激活
        await typeInChatInput(''); // 只激活窗口
        await sleep(500);
      }

      // Step 3: 清空输入框内容（Cmd+A 全选 + Delete）
      await clearInputField();
      await sleep(300);

      // Step 4: 输入上一条消息
      const typed = await typeInChatInput(this.lastMessage);
      if (!typed) {
        // fallback: 写剪贴板后粘贴
        await vscode.env.clipboard.writeText(this.lastMessage);
        await sleep(200);
        await pasteFromClipboard();
      }

      await sleep(500);

      // Step 5: 按 Enter 发送
      await pressEnterInChat();

      this.isRetrying = false;
      this._onRetryComplete.fire(true);
    } catch (err) {
      console.error('[CursorAutoRetry] 自动重试失败:', err);
      this.isRetrying = false;
      this._onRetryComplete.fire(false);

      vscode.window.showErrorMessage(
        `Cursor Auto Retry: 自动重试失败 - ${String(err)}`
      );
    }
  }

  private async focusChatViaVSCode(): Promise<boolean> {
    const commands = [
      'cursor.chat.focusInput',
      'workbench.action.chat.focusInput',
      'workbench.panel.chat.view.copilot.focus',
    ];
    for (const cmd of commands) {
      try {
        await vscode.commands.executeCommand(cmd);
        return true;
      } catch { /* next */ }
    }
    return false;
  }

  dispose(): void {
    this.stop(); // stop() 内部已调用 cancelConfirmTimer
    this._onDetected.dispose();
    this._onRetryComplete.dispose();
  }
}

async function clearInputField(): Promise<void> {
  const script = `
    tell application "System Events"
      tell process "Cursor"
        keystroke "a" using command down
        delay 0.1
        key code 51
      end tell
    end tell
  `;
  const { exec } = await import('child_process');
  const { promisify } = await import('util');
  const execAsync = promisify(exec);
  await execAsync(`osascript -e '${script}'`);
}

async function pasteFromClipboard(): Promise<void> {
  const script = `
    tell application "System Events"
      tell process "Cursor"
        keystroke "v" using command down
      end tell
    end tell
  `;
  const { exec } = await import('child_process');
  const { promisify } = await import('util');
  const execAsync = promisify(exec);
  await execAsync(`osascript -e '${script}'`);
}

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}
