import * as vscode from 'vscode';
import { MonitorState, MessageRecord, RetryConfig } from './types';

export class CursorMonitor implements vscode.Disposable {
  private state: MonitorState = MonitorState.Idle;
  private lastMessage: MessageRecord | null = null;
  private timeoutHandle: NodeJS.Timeout | null = null;
  private readonly _onStateChange = new vscode.EventEmitter<MonitorState>();
  private readonly _onRetry = new vscode.EventEmitter<MessageRecord>();

  readonly onStateChange = this._onStateChange.event;
  readonly onRetry = this._onRetry.event;

  constructor(private getConfig: () => RetryConfig) {}

  getState(): MonitorState {
    return this.state;
  }

  getLastMessage(): MessageRecord | null {
    return this.lastMessage;
  }

  /**
   * 记录用户发送的消息，并启动超时监控定时器
   */
  recordMessageSent(content: string): void {
    const config = this.getConfig();
    if (!config.enabled) {
      return;
    }

    // 如果有新消息发送，重置重试计数（新的对话轮次）
    const isNewMessage =
      !this.lastMessage || this.lastMessage.content !== content;

    this.lastMessage = {
      content,
      timestamp: Date.now(),
      retryCount: isNewMessage ? 0 : (this.lastMessage?.retryCount ?? 0),
    };

    this.setState(MonitorState.Waiting);
    this.startTimeout();
  }

  /**
   * 收到响应信号，取消超时定时器
   */
  notifyResponseReceived(): void {
    this.clearTimeout();
    if (
      this.state === MonitorState.Waiting ||
      this.state === MonitorState.Generating
    ) {
      this.setState(MonitorState.Generating);
    }
  }

  /**
   * 通知生成完成
   */
  notifyGenerationComplete(): void {
    this.clearTimeout();
    if (this.lastMessage) {
      this.lastMessage.retryCount = 0;
    }
    this.setState(MonitorState.Idle);
  }

  /**
   * 手动触发立即重试
   */
  async triggerRetryNow(): Promise<boolean> {
    if (!this.lastMessage) {
      vscode.window.showWarningMessage(
        'Cursor Auto Retry: 没有记录到上一条消息，无法重试'
      );
      return false;
    }
    return this.doRetry(this.lastMessage);
  }

  /**
   * 启用监控
   */
  enable(): void {
    if (this.state === MonitorState.Disabled) {
      this.setState(MonitorState.Idle);
    }
  }

  /**
   * 禁用监控
   */
  disable(): void {
    this.clearTimeout();
    this.setState(MonitorState.Disabled);
  }

  private startTimeout(): void {
    this.clearTimeout();
    const config = this.getConfig();
    const ms = config.timeoutSeconds * 1000;

    this.timeoutHandle = setTimeout(async () => {
      if (
        this.state === MonitorState.Waiting ||
        this.state === MonitorState.Generating
      ) {
        await this.handleTimeout();
      }
    }, ms);
  }

  private async handleTimeout(): Promise<void> {
    const config = this.getConfig();
    if (!this.lastMessage) {
      return;
    }

    if (this.lastMessage.retryCount >= config.maxRetries) {
      vscode.window.showWarningMessage(
        `Cursor Auto Retry: 已超过最大重试次数 (${config.maxRetries})，请手动检查`
      );
      this.setState(MonitorState.Idle);
      return;
    }

    this.setState(MonitorState.TimedOut);
    await this.doRetry(this.lastMessage);
  }

  private async doRetry(message: MessageRecord): Promise<boolean> {
    const config = this.getConfig();
    this.setState(MonitorState.Retrying);

    message.retryCount++;
    this._onRetry.fire(message);

    if (config.showNotifications) {
      vscode.window.showInformationMessage(
        `Cursor Auto Retry: 检测到超时，正在自动重试 (第 ${message.retryCount} 次)...`
      );
    }

    try {
      // Step 1: 停止当前生成
      await vscode.commands.executeCommand('workbench.action.chat.stop');
      await this.sleep(500);

      // Step 2: 根据配置决定是否开启新 Chat
      if (config.autoOpenNewChat) {
        await this.openNewAgentChat();
        await this.sleep(1000);
      }

      // Step 3: 将消息写入剪贴板并聚焦 Chat 输入框后粘贴发送
      await vscode.env.clipboard.writeText(message.content);
      await this.sleep(300);

      // Step 4: 聚焦到 Cursor Chat 输入框
      const focused = await this.focusChatInput();
      if (!focused) {
        // fallback: 通知用户手动粘贴
        vscode.window.showWarningMessage(
          `Cursor Auto Retry: 无法自动聚焦输入框。消息已复制到剪贴板，请手动粘贴发送：\n${message.content.substring(0, 50)}...`
        );
        this.setState(MonitorState.Idle);
        return false;
      }

      await this.sleep(config.retryDelay);

      // Step 5: 粘贴消息内容
      await vscode.commands.executeCommand(
        'editor.action.clipboardPasteAction'
      );
      await this.sleep(300);

      // Step 6: 发送消息 (模拟按 Enter 提交)
      await vscode.commands.executeCommand('cursorAutoRetry.internalSubmit');

      // 重新启动超时监控
      this.setState(MonitorState.Waiting);
      this.startTimeout();
      return true;
    } catch (err) {
      console.error('[CursorAutoRetry] 重试失败:', err);
      vscode.window.showErrorMessage(
        `Cursor Auto Retry: 重试失败 - ${String(err)}`
      );
      this.setState(MonitorState.Idle);
      return false;
    }
  }

  /**
   * 打开新的 Agent 对话框
   * 尝试多个已知的 Cursor 命令
   */
  private async openNewAgentChat(): Promise<void> {
    const newChatCommands = [
      'cursor.newAgentChat',
      'cursor.chat.newAgentChat',
      'workbench.action.chat.newChat',
      'workbench.action.aichat.newEditSession',
    ];

    for (const cmd of newChatCommands) {
      try {
        await vscode.commands.executeCommand(cmd);
        return;
      } catch {
        // 尝试下一个命令
      }
    }
    // 所有命令都失败则忽略，继续在当前对话重试
  }

  /**
   * 聚焦到 Cursor Chat 输入框
   */
  private async focusChatInput(): Promise<boolean> {
    const focusCommands = [
      'cursor.chat.focusInput',
      'workbench.action.chat.focusInput',
      'workbench.panel.chat.view.copilot.focus',
      'workbench.action.aichat.focus',
      'cursor.openChat',
    ];

    for (const cmd of focusCommands) {
      try {
        await vscode.commands.executeCommand(cmd);
        return true;
      } catch {
        // 尝试下一个命令
      }
    }
    return false;
  }

  private setState(newState: MonitorState): void {
    if (this.state !== newState) {
      this.state = newState;
      this._onStateChange.fire(newState);
    }
  }

  private clearTimeout(): void {
    if (this.timeoutHandle) {
      clearTimeout(this.timeoutHandle);
      this.timeoutHandle = null;
    }
  }

  private sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  dispose(): void {
    this.clearTimeout();
    this._onStateChange.dispose();
    this._onRetry.dispose();
  }
}
