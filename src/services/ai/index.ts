import type { Settings } from '@/domain/settings';
import { SecureKeyStore, type KeyStore } from './keyStore';
import { OpenAiCompatibleClient, type ClientOptions } from './OpenAiCompatibleClient';
import { PRESETS } from './presets';
import type { AiClient } from './types';

export { AiError, type AiClient, type AiErrorKind, type AiRequest, type ProviderId } from './types';
export { PRESETS, type ProviderPreset } from './presets';
export { MemoryKeyStore, SecureKeyStore, type KeyStore } from './keyStore';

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
