import { execSync, exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

/**
 * 通过 osascript 检测 Cursor 窗口中是否出现特定文字
 * 需要在 系统偏好设置 → 隐私与安全 → 辅助功能 中授权 Cursor
 */
export async function detectTextInCursorWindow(text: string): Promise<boolean> {
  const script = `
    tell application "System Events"
      if not (exists process "Cursor") then return "no_process"
      tell process "Cursor"
        try
          set allText to entire contents
          if allText contains "${text}" then
            return "found"
          else
            return "not_found"
          end if
        on error
          return "error"
        end try
      end tell
    end tell
  `;
  try {
    const { stdout } = await execAsync(`osascript -e '${script}'`);
    return stdout.trim() === 'found';
  } catch {
    return false;
  }
}

/**
 * 读取 Cursor Chat 输入框当前内容
 */
export async function readChatInputContent(): Promise<string> {
  // 方案1：读取当前聚焦元素的内容
  const script = `
    tell application "System Events"
      tell process "Cursor"
        try
          set focusedEl to focused UI element
          return value of focusedEl
        on error
          return ""
        end try
      end tell
    end tell
  `;
  try {
    const { stdout } = await execAsync(`osascript -e '${script}'`);
    return stdout.trim();
  } catch {
    return '';
  }
}

/**
 * 用 osascript 点击 Cursor 中的"停止生成"按钮
 * Cursor 的停止按钮通常是一个方形图标按钮
 */
export async function clickStopButton(): Promise<boolean> {
  // 尝试按 Escape 键停止生成
  const script = `
    tell application "System Events"
      tell process "Cursor"
        keystroke (ASCII character 27)
      end tell
    end tell
  `;
  try {
    await execAsync(`osascript -e '${script}'`);
    return true;
  } catch {
    return false;
  }
}

/**
 * 用 osascript 聚焦 Cursor Chat 输入框并输入文字
 */
export async function typeInChatInput(message: string): Promise<boolean> {
  // 先激活 Cursor 窗口
  const activateScript = `tell application "Cursor" to activate`;
  try {
    await execAsync(`osascript -e '${activateScript}'`);
    await sleep(500);

    // 使用 keystroke 输入文字
    // 注意：需要转义特殊字符
    const escaped = message
      .replace(/\\/g, '\\\\')
      .replace(/"/g, '\\"')
      .replace(/'/g, "'\\''");

    const typeScript = `
      tell application "System Events"
        tell process "Cursor"
          keystroke "${escaped}"
        end tell
      end tell
    `;
    await execAsync(`osascript -e '${typeScript}'`);
    return true;
  } catch {
    return false;
  }
}

/**
 * 用 osascript 模拟按下 Cmd+Enter 或 Enter 发送消息
 */
export async function pressEnterInChat(): Promise<void> {
  const script = `
    tell application "System Events"
      tell process "Cursor"
        key code 36
      end tell
    end tell
  `;
  await execAsync(`osascript -e '${script}'`);
}

/**
 * 检查 Accessibility 权限是否已授权
 */
export function checkAccessibilityPermission(): boolean {
  try {
    const result = execSync(
      `osascript -e 'tell application "System Events" to get name of first process'`,
      { timeout: 3000 }
    ).toString();
    return result.trim().length > 0;
  } catch {
    return false;
  }
}

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}
