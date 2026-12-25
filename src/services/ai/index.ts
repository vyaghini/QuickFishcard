import type { Settings } from '@/domain/settings';
import type { KeyStore } from './keyStore';
import { SecureKeyStore } from './secureKeyStore';
import { OpenAiCompatibleClient, type ClientOptions } from './OpenAiCompatibleClient';
import { PRESETS } from './presets';
import type { AiClient } from './types';

export { AiError, type AiClient, type AiErrorKind, type AiRequest, type ProviderId } from './types';
export { PRESETS, type ProviderPreset } from './presets';
export { MemoryKeyStore, type KeyStore } from './keyStore';
export { SecureKeyStore } from './secureKeyStore';

// Builds the client for the provider and model chosen in Settings.
export function createAiClient(
  settings: Pick<Settings, 'aiProvider' | 'aiModel'>,
  deps: { keyStore?: KeyStore; fetchFn?: ClientOptions['fetchFn']; timeoutMs?: number } = {},
): AiClient {
  const preset = PRESETS[settings.aiProvider];
  return new OpenAiCompatibleClient({
    preset,
    model: settings.aiModel ?? preset.defaultModel,
    keyStore: deps.keyStore ?? new SecureKeyStore(),
    fetchFn: deps.fetchFn,
    timeoutMs: deps.timeoutMs,
  });
}
