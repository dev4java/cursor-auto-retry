import * as vscode from 'vscode';
import { MonitorState } from './types';

export class StatusBarManager implements vscode.Disposable {
  private readonly item: vscode.StatusBarItem;

  constructor() {
    this.item = vscode.window.createStatusBarItem(
      vscode.StatusBarAlignment.Right,
      100
    );
    this.item.command = 'cursorAutoRetry.showMenu';
    this.update(MonitorState.Idle, null);
    this.item.show();
  }

  update(state: MonitorState, retryCount: number | null): void {
    switch (state) {
      case MonitorState.Idle:
        this.item.text = '$(check) Auto Retry';
        this.item.tooltip = 'Cursor Auto Retry: 监控中，空闲\n点击查看选项';
        this.item.backgroundColor = undefined;
        break;

      case MonitorState.Waiting:
        this.item.text = '$(loading~spin) 等待响应...';
        this.item.tooltip = `Cursor Auto Retry: 正在等待 Cursor Agent 响应\n超时后将自动重试`;
        this.item.backgroundColor = undefined;
        break;

      case MonitorState.Generating:
        this.item.text = '$(sync~spin) 生成中...';
        this.item.tooltip = 'Cursor Auto Retry: Cursor 正在生成响应';
        this.item.backgroundColor = undefined;
        break;

      case MonitorState.TimedOut:
        this.item.text = '$(warning) 检测到超时!';
        this.item.tooltip = 'Cursor Auto Retry: 检测到 taking longer than expected，准备重试';
        this.item.backgroundColor = new vscode.ThemeColor(
          'statusBarItem.warningBackground'
        );
        break;

      case MonitorState.Retrying:
        this.item.text = `$(refresh~spin) 重试中 ${retryCount ? `(${retryCount})` : ''}`;
        this.item.tooltip = `Cursor Auto Retry: 正在自动重试 (第 ${retryCount ?? 1} 次)`;
        this.item.backgroundColor = new vscode.ThemeColor(
          'statusBarItem.warningBackground'
        );
        break;

      case MonitorState.Disabled:
        this.item.text = '$(circle-slash) Auto Retry (已禁用)';
        this.item.tooltip = 'Cursor Auto Retry: 监控已禁用\n点击启用';
        this.item.backgroundColor = undefined;
        break;
    }
  }

  dispose(): void {
    this.item.dispose();
  }
}
