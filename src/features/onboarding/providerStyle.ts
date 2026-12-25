import type { ProviderId } from '@/services/ai';

// How each provider is shown in the picker. The tile is a plain colored letter, not a brand logo.
export const PROVIDER_STYLE: Record<
  ProviderId,
  { letter: string; color: string; subtitle: string; badge?: string }
> = {
  gemini: { letter: 'G', color: '#4C7BF4', subtitle: 'Quick to set up', badge: 'Free tier' },
  openai: { letter: 'O', color: '#10A37F', subtitle: 'GPT models' },
  openrouter: { letter: 'R', color: '#6D5BD0', subtitle: 'Many models, one key' },
};

export const PROVIDER_ORDER: ProviderId[] = ['gemini', 'openai', 'openrouter'];
