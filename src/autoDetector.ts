import * as vscode from 'vscode';
import {
  clickStopButton,
  typeInChatInput,
  pressEnterInChat,
} from './accessibility';

export class AutoDetector implements vscode.Disposable {
  private retryTimer: NodeJS.Timeout | null = null;
  private lastMessage: string = '';
  private retryCount: number = 0;
  private isRetrying: boolean = false;
  private enabled: boolean = true;

  private readonly _onDetected = new vscode.EventEmitter<void>();
  private readonly _onRetryComplete = new vscode.EventEmitter<boolean>();
  readonly onDetected = this._onDetected.event;
  readonly onRetryComplete = this._onRetryComplete.event;

  constructor(
    private getTimeoutMs: () => number,
    private getMaxRetries: () => number,
    private showNotifications: () => boolean
  ) {}

  start(): void {
    this.enabled = true;
    // 如果有待重试的消息，重启计时器
    if (this.lastMessage) {
      this.scheduleRetry();
    }
  }

  stop(): void {
    this.enabled = false;
    this.clearTimer();
  }

  /**
   * 用户发出新消息时调用：记录消息并启动超时计时器
   */
  setCurrentMessage(msg: string): void {
    this.lastMessage = msg;
    this.retryCount = 0;
    this.isRetrying = false;
    if (this.enabled) {
      this.scheduleRetry();
    }
  }

  /**
   * Cursor 正常响应后调用：重置状态，取消计时器
   */
  clearCurrentMessage(): void {
    this.lastMessage = '';
    this.retryCount = 0;
    this.isRetrying = false;
    this.clearTimer();
  }

  private scheduleRetry(): void {
    this.clearTimer();
    const timeoutMs = this.getTimeoutMs();
    this.retryTimer = setTimeout(async () => {
      if (!this.isRetrying && this.lastMessage && this.enabled) {
        this._onDetected.fire();
        await this.triggerAutoRetry();
      }
    }, timeoutMs);
  }

  private clearTimer(): void {
    if (this.retryTimer) {
      clearTimeout(this.retryTimer);
      this.retryTimer = null;
    }
  }

  async triggerAutoRetry(): Promise<void> {
    if (!this.lastMessage) {
      // 没有记录到消息，让用户手动输入
      const input = await vscode.window.showInputBox({
        title: 'Cursor Auto Retry：手动重试',
        prompt: '请输入要重发的消息内容',
        placeHolder: '粘贴或输入上一条发送的消息...',
        ignoreFocusOut: true,
      });
      if (!input?.trim()) {
        return;
      }
      this.lastMessage = input.trim();
      this.retryCount = 0;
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
        `Cursor Auto Retry: 超时未响应，正在自动重试 (第 ${this.retryCount} 次)...`
      );
    }

    try {
      // Step 1: 停止当前生成（Escape）
      await clickStopButton();
      await sleep(800);

      // Step 2: 激活并聚焦 Chat 输入框
      const focused = await this.focusChatViaVSCode();
      await sleep(600);

      if (!focused) {
        await typeInChatInput('');
        await sleep(500);
      }

      // Step 3: 清空输入框（Cmd+A + Delete）
      await clearInputField();
      await sleep(300);

      // Step 4: 输入上一条消息（失败则走剪贴板粘贴）
      const typed = await typeInChatInput(this.lastMessage);
      if (!typed) {
        await vscode.env.clipboard.writeText(this.lastMessage);
        await sleep(200);
        await pasteFromClipboard();
      }

      await sleep(500);

      // Step 5: 回车发送
      await pressEnterInChat();

      this.isRetrying = false;
      this._onRetryComplete.fire(true);

      // 重试后重新启动计时器，防止再次卡住
      if (this.enabled) {
        this.scheduleRetry();
      }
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
      } catch { /* try next */ }
    }
    return false;
  }

  dispose(): void {
    this.stop();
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
