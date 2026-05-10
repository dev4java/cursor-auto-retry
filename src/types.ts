export interface RetryConfig {
  enabled: boolean;
  timeoutSeconds: number;
  maxRetries: number;
  retryDelay: number;
  autoOpenNewChat: boolean;
  showNotifications: boolean;
}

export enum MonitorState {
  Idle = 'idle',           // 空闲，无正在进行的请求
  Waiting = 'waiting',     // 已发送消息，等待响应
  Generating = 'generating', // 正在生成响应
  TimedOut = 'timed_out',  // 超时，准备重试
  Retrying = 'retrying',   // 重试中
  Disabled = 'disabled',   // 监控已禁用
}

export interface MessageRecord {
  content: string;
  timestamp: number;
  retryCount: number;
}
