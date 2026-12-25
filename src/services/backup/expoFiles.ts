import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';

import type { BackupFiles } from './files';

export class ExpoBackupFiles implements BackupFiles {
  async saveAndShare(fileName: string, text: string): Promise<void> {
    const uri = `${FileSystem.cacheDirectory}${fileName}`;
    await FileSystem.writeAsStringAsync(uri, text);
    if (!(await Sharing.isAvailableAsync()))
      throw new Error('Sharing is not available on this phone');
    await Sharing.shareAsync(uri, {
      mimeType: 'application/json',
      dialogTitle: 'Save your Gulp backup',
    });
  }

  async pickAndRead(): Promise<string | null> {
    const picked = await DocumentPicker.getDocumentAsync({
      type: ['application/json', 'text/plain', '*/*'],
      copyToCacheDirectory: true,
      multiple: false,
    });
    if (picked.canceled || picked.assets.length === 0) return null;
    return FileSystem.readAsStringAsync(picked.assets[0].uri);
  }
}
