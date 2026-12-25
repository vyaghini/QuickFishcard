import * as ExpoClipboard from 'expo-clipboard';

export interface Clipboard {
  /** The text on the clipboard, or '' if there is none. */
  readText(): Promise<string>;
}

export class ExpoClipboardReader implements Clipboard {
  async readText(): Promise<string> {
    try {
      return await ExpoClipboard.getStringAsync();
    } catch {
      return '';
    }
  }
}
