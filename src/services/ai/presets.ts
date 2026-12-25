import type { ProviderId } from './types';

export type ProviderPreset = {
  id: ProviderId;
  name: string;
  baseUrl: string; // requests go to `${baseUrl}/chat/completions`
  defaultModel: string;
  keyPageUrl: string;
  supportsJsonMode: boolean;
  /** Sent as `reasoning_effort` to keep "thinking" short; models that refuse it are retried without. */
  reasoningEffort?: 'minimal';
};

// Facts below were read from each provider's own docs on 2026-12-25. Model names change often:
// re-check them against the docs before each release, and see the comparison script (task 1.8).
//  - Gemini: https://aistudio.google.com/docs/models. gemini-3.5-flash-lite is stable and has a free tier;
//            checked 2026-12-25 it answers in under a second with minimal thinking, while gemini-3.8-flash
//            and gemini-3.6-flash returned 503 "high demand" and took 20s+ with default thinking.
//            and the OpenAI-compatible endpoint under /v1beta/openai/
//  - OpenAI: https://developers.openai.com/api/docs/models (gpt-6.2-sol is listed as the mid-tier model)
//  - OpenRouter: https://openrouter.ai/api/v1, model ids carry a "provider/" prefix
export const PRESETS: Record<ProviderId, ProviderPreset> = {
  gemini: {
    id: 'gemini',
    name: 'Google Gemini',
    baseUrl: 'https://generativelanguage.googleapis.com/v1beta/openai',
    defaultModel: 'gemini-3.5-flash-lite',
    keyPageUrl: 'https://aistudio.google.com/apikey',
    supportsJsonMode: true,
    reasoningEffort: 'minimal',
  },
  openai: {
    id: 'openai',
    name: 'OpenAI',
    baseUrl: 'https://api.openai.com/v1',
    defaultModel: 'gpt-6.2-sol',
    keyPageUrl: 'https://platform.openai.com/api-keys',
    supportsJsonMode: true,
  },
  openrouter: {
    id: 'openrouter',
    name: 'OpenRouter',
    baseUrl: 'https://openrouter.ai/api/v1',
    defaultModel: 'google/gemini-3.8-flash',
    keyPageUrl: 'https://openrouter.ai/keys',
    supportsJsonMode: false, // depends on the model behind it, so leave it to the prompt
  },
};
