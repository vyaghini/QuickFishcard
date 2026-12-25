import type { CardRepository, SettingsRepository } from '@/data/repositories';
import type { Settings } from '@/domain/settings';
import type { Card } from '@/domain/types';
import { AiError, createAiClient, type AiClient } from '../ai';
import { generateCardContent } from './generateCard';
import { parseExamplesReply, parseSideInfoReply } from './parseExtras';
import {
  buildMoreExamplesPrompt,
  buildSideInfoPrompt,
  MORE_EXAMPLES_COUNT,
  type ExtraPromptCard,
} from './prompts';
import { requestWithRetry } from './requestJson';

export type GenerateOutcome =
  | { status: 'ready'; card: Card }
  // Cannot be fixed by waiting (bad key, a word the model rejects, bad output). The card is marked failed.
  | { status: 'failed'; card: Card }
  // Worth trying again later (no network, rate limit, timeout, server). The card is left unchanged.
  | { status: 'retry'; error: AiError; retryAfterMs: number | null }
  // The caller aborted the request. The card is left unchanged.
  | { status: 'cancelled' }
  | { status: 'missing' };

export type RegenerateOutcome =
  | { status: 'ready'; card: Card }
  // The model says the word is not real. The card is left as it was.
  | { status: 'rejected'; reason: string }
  // Could not get new content. The card is left as it was.
  | { status: 'error'; error: AiError }
  | { status: 'missing' };

export type GeneratorDeps = {
  cards: CardRepository;
  settings: SettingsRepository;
  /** Builds the AI client for the provider and model currently chosen in Settings. */
  createClient?: (settings: Settings) => AiClient;
};

export class CardGenerator {
  private readonly createClient: (settings: Settings) => AiClient;

  constructor(private readonly deps: GeneratorDeps) {
    this.createClient = deps.createClient ?? ((s) => createAiClient(s));
  }

  /**
   * Fills in a card: meanings, examples and part of speech. Works for a pending card, a failed
   * one being retried, and a ready one being regenerated (its review history is kept).
   */
  async generateCard(cardId: string, signal?: AbortSignal): Promise<GenerateOutcome> {
    const card = await this.deps.cards.get(cardId);
    if (!card) return { status: 'missing' };
    const settings = await this.deps.settings.getAll();

    let reply;
    try {
      reply = await generateCardContent(this.createClient(settings), {
        word: card.word,
        learningLanguage: card.languageLearn,
        nativeLanguage: card.languageNative,
        meaningsPerWord: settings.meaningsPerWord,
        examplesPerCard: settings.examplesPerCard,
        signal,
      });
    } catch (error) {
      if (!(error instanceof AiError)) throw error;
      if (error.kind === 'cancelled') return { status: 'cancelled' };
      if (error.retryable) return { status: 'retry', error, retryAfterMs: error.retryAfterMs };
      return this.fail(cardId, error.message);
    }

    if (reply.kind === 'rejected') return this.fail(cardId, reply.reason);

    // An inflected word becomes a card for its dictionary form (verb: infinitive, adjective:
    // masculine singular, noun: nominative singular).
    const word = await this.headwordFor(card, reply.content.headword);
    if (word === 'taken') {
      return this.fail(
        cardId,
        `“${reply.content.headword}” (the dictionary form of “${card.word}”) is already in your deck.`,
      );
    }

    const updated = await this.deps.cards.update(cardId, {
      ...(word === null ? {} : { word }),
      status: 'ready',
      errorMessage: null,
      partOfSpeech: reply.content.partOfSpeech,
      meanings: reply.content.meanings,
      examples: reply.content.examples,
      // Anything fetched earlier belonged to the old content.
      extraExamples: [],
      sideInfo: null,
    });
    return updated ? { status: 'ready', card: updated } : { status: 'missing' };
  }

  /**
   * The editor's Regenerate button: replaces the content of a card that is already made. Unlike
   * generateCard it never marks the card failed. If anything goes wrong the old card stays as it
   * was and the error is returned for the screen to show.
   */
  async regenerateCard(cardId: string, signal?: AbortSignal): Promise<RegenerateOutcome> {
    const card = await this.deps.cards.get(cardId);
    if (!card) return { status: 'missing' };
    const settings = await this.deps.settings.getAll();

    let reply;
    try {
      reply = await generateCardContent(this.createClient(settings), {
        word: card.word,
        learningLanguage: card.languageLearn,
        nativeLanguage: card.languageNative,
        meaningsPerWord: settings.meaningsPerWord,
        examplesPerCard: settings.examplesPerCard,
        normalizeVerb: false, // the word is already as the learner wants it
        signal,
      });
    } catch (error) {
      if (error instanceof AiError) return { status: 'error', error };
      throw error;
    }
    if (reply.kind === 'rejected') return { status: 'rejected', reason: reply.reason };

    const updated = await this.deps.cards.update(cardId, {
      status: 'ready',
      errorMessage: null,
      partOfSpeech: reply.content.partOfSpeech,
      meanings: reply.content.meanings,
      examples: reply.content.examples,
      extraExamples: [],
      sideInfo: null,
    });
    return updated ? { status: 'ready', card: updated } : { status: 'missing' };
  }

  /** The "More examples" button. Fetched once, then kept on the card. */
  async moreExamples(cardId: string, signal?: AbortSignal): Promise<Card> {
    const card = await this.readyCard(cardId);
    if (card.extraExamples.length > 0) return card;

    const client = this.createClient(await this.deps.settings.getAll());
    const existing = card.examples.map((e) => e.text);
    const examples = await requestWithRetry(
      client,
      buildMoreExamplesPrompt(promptCard(card), existing),
      (text) => parseExamplesReply(text, { count: MORE_EXAMPLES_COUNT, existing }),
      signal,
    );
    return this.save(cardId, { extraExamples: examples });
  }

  /** The "Learn more" button. Fetched once, then kept on the card. */
  async sideInfo(cardId: string, signal?: AbortSignal): Promise<Card> {
    const card = await this.readyCard(cardId);
    if (card.sideInfo !== null) return card;

    const client = this.createClient(await this.deps.settings.getAll());
    const sections = await requestWithRetry(
      client,
      buildSideInfoPrompt(promptCard(card)),
      parseSideInfoReply,
      signal,
    );
    return this.save(cardId, { sideInfo: sections });
  }

  /**
   * The word to rename the card to, or null to keep it as it is. 'taken' means the infinitive
   * already has a card of its own, so this one would be a duplicate.
   */
  private async headwordFor(card: Card, headword: string | null): Promise<string | 'taken' | null> {
    if (headword === null) return null;
    const existing = await this.deps.cards.findByWord(
      headword,
      card.languageLearn,
      card.languageNative,
    );
    if (existing === null) return headword;
    return existing.id === card.id ? null : 'taken';
  }

  private async fail(cardId: string, message: string): Promise<GenerateOutcome> {
    const card = await this.deps.cards.update(cardId, { status: 'failed', errorMessage: message });
    return card ? { status: 'failed', card } : { status: 'missing' };
  }

  private async readyCard(cardId: string): Promise<Card> {
    const card = await this.deps.cards.get(cardId);
    if (!card) throw new Error('Card not found');
    if (card.status !== 'ready') throw new Error('Card is not ready yet');
    return card;
  }

  private async save(
    cardId: string,
    patch: Parameters<CardRepository['update']>[1],
  ): Promise<Card> {
    const card = await this.deps.cards.update(cardId, patch);
    if (!card) throw new Error('Card not found');
    return card;
  }
}

function promptCard(card: Card): ExtraPromptCard {
  return {
    word: card.word,
    learningLanguage: card.languageLearn,
    nativeLanguage: card.languageNative,
    meanings: card.meanings.map((m) => m.text),
  };
}
