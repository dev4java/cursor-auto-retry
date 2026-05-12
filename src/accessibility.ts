import { exec } from 'child_process';
import { promisify } from 'util';

const execAsync = promisify(exec);

/**
 * 读取 Cursor Chat 输入框当前内容（读取 focused 元素的 value）
 */
export async function readChatInputContent(): Promise<string> {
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
    const { stdout } = await execAsync(`osascript << 'OSASCRIPT_EOF'\n${script}\nOSASCRIPT_EOF`);
    return stdout.trim();
  } catch {
    return '';
  }
}

/**
 * 按 Escape 停止当前生成
 */
export async function clickStopButton(): Promise<boolean> {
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
 * 激活 Cursor 窗口并输入文字
 */
export async function typeInChatInput(message: string): Promise<boolean> {
  const activateScript = `tell application "Cursor" to activate`;
  try {
    await execAsync(`osascript -e '${activateScript}'`);
    await sleep(500);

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
 * 模拟按下 Enter 发送消息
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

function sleep(ms: number): Promise<void> {
  return new Promise((r) => setTimeout(r, ms));
}
