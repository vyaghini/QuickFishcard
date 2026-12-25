// Where backup files come from and go to. The phone version uses the share sheet and the
// document picker; tests use a fake.
export interface BackupFiles {
  /** Saves the text as a file and opens the share sheet so the user can keep it somewhere. */
  saveAndShare(fileName: string, text: string): Promise<void>;
  /** Lets the user pick a backup file and returns its text, or null if they cancelled. */
  pickAndRead(): Promise<string | null>;
}
