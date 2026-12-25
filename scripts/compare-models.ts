/**
 * Compares the card quality of the supported AI providers on the same words, so the default model
 * for each provider can be chosen by reading real output.
 *
 *   GEMINI_API_KEY=... OPENAI_API_KEY=... OPENROUTER_API_KEY=... npm run compare -- --lang es
 *
 * Options
 *   --lang es|pl|...      language being learned (default es)
 *   --native en|...       the learner's language (default en)
 *   --providers a,b       subset of gemini,openai,openrouter (default: every provider that has a key)
 *   --words path          text file with one word per line instead of the built-in list
 *   --extras N            also try "More examples" and "Learn more" on the first N words (default 3)
 *   --dry                 use a fake model and no keys, to check the plumbing
 *
 * Override a model with GEMINI_MODEL, OPENAI_MODEL or OPENROUTER_MODEL. Keys are read from the
 * environment only and are never printed or written to the report.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { languageName, LANGUAGES, type LanguageCode } from '../src/domain/languages';
import type { Example, SideInfoSection } from '../src/domain/types';
import type { AiClient } from '../src/services/ai/types';
import { AiError } from '../src/services/ai/types';
import { MemoryKeyStore } from '../src/services/ai/keyStore';
import { OpenAiCompatibleClient } from '../src/services/ai/OpenAiCompatibleClient';
import { PRESETS } from '../src/services/ai/presets';
import type { ProviderId } from '../src/services/ai/types';
import { generateCardContent } from '../src/services/generation/generateCard';
import type { CardReply } from '../src/services/generation/parseCard';
import { parseExamplesReply, parseSideInfoReply } from '../src/services/generation/parseExtras';
import {
  buildMoreExamplesPrompt,
  buildSideInfoPrompt,
  MORE_EXAMPLES_COUNT,
} from '../src/services/generation/prompts';
import { requestWithRetry } from '../src/services/generation/requestJson';

// ---- words -----------------------------------------------------------------------------------

const WORDS: Partial<Record<LanguageCode, string[]>> = {
  es: [
    'aprovechar',
    'madrugar',
    'desahogarse',
    'estrenar',
    'sobremesa',
    'empeñarse',
    'echar de menos',
    'tener ganas de',
    'quedar',
    'soler',
    'ojalá',
    'enterarse',
    'sin embargo',
    'a pesar de',
    'cariño',
    'dar igual',
    'contratar',
    'merecer la pena',
    'acordarse',
    'aprovehar', // last one is a typo on purpose
  ],
  pl: [
    'chociaż',
    'wprawdzie',
    'dopiero',
    'zapomnieć',
    'przepraszam',
    'żeby',
    'odpowiedzieć',
    'spotkanie',
    'pomimo',
    'zdziwić się',
    'mieć ochotę',
    'na pewno',
    'zdążyć',
    'brakować',
    'wolność',
    'łódź',
    'szczęście',
    'wszystko',
    'zaraz',
    'przeprasam', // last one is a typo on purpose
  ],
};

// ---- options ---------------------------------------------------------------------------------

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i === -1 ? undefined : process.argv[i + 1];
}
const flag = (name: string) => process.argv.includes(`--${name}`);

const learning = (arg('lang') ?? 'es') as LanguageCode;
const native = (arg('native') ?? 'en') as LanguageCode;
if (!LANGUAGES.some((l) => l.code === learning) || !LANGUAGES.some((l) => l.code === native)) {
  throw new Error(`Unknown language. Use one of: ${LANGUAGES.map((l) => l.code).join(', ')}`);
}
const dry = flag('dry');
const extrasCount = Number(arg('extras') ?? 3);
const wordsFile = arg('words');
const words = wordsFile
  ? readFileSync(wordsFile, 'utf8')
      .split('\n')
      .map((w) => w.trim())
      .filter(Boolean)
  : (WORDS[learning] ?? []);
if (words.length === 0)
  throw new Error(`No built-in words for "${learning}". Pass --words file.txt`);

const ENV_KEY: Record<ProviderId, string> = {
  gemini: 'GEMINI_API_KEY',
  openai: 'OPENAI_API_KEY',
  openrouter: 'OPENROUTER_API_KEY',
};
const requested = (arg('providers')?.split(',') ?? Object.keys(PRESETS)) as ProviderId[];
const providers = dry ? requested : requested.filter((p) => process.env[ENV_KEY[p]]);
if (providers.length === 0) {
  throw new Error(`No API keys found. Set ${Object.values(ENV_KEY).join(', ')} (or use --dry).`);
}

// ---- clients ---------------------------------------------------------------------------------

function modelFor(p: ProviderId): string {
  return process.env[`${p.toUpperCase()}_MODEL`] ?? PRESETS[p].defaultModel;
}

function fakeClient(): AiClient {
  return {
    testConnection: async () => {},
    listModels: async () => [],
    complete: async (req) => {
      const word = /: "([^"]*)"/.exec(req.user)?.[1] ?? 'word';
      if (req.user.includes('"sections"')) {
        return JSON.stringify({ sections: [{ title: 'Memory tip', body: `Think of ${word}.` }] });
      }
      if (req.user.includes('"examples": [{"text"') && req.user.includes('more natural')) {
        return JSON.stringify({
          examples: [
            { text: `Otra frase con ${word} ${Math.random()}.`, translation: 'Another sentence.' },
          ],
        });
      }
      return JSON.stringify({
        valid: true,
        partOfSpeech: 'verb',
        meanings: [{ text: `meaning of ${word}` }, { text: 'second meaning' }],
        examples: [1, 2, 3].map((n) => ({
          text: `Frase ${n} con ${word}.`,
          translation: `Sentence ${n}.`,
        })),
      });
    },
  };
}

function clientFor(p: ProviderId): AiClient {
  if (dry) return fakeClient();
  const keyStore = new MemoryKeyStore();
  void keyStore.set(p, process.env[ENV_KEY[p]] as string);
  return new OpenAiCompatibleClient({
    preset: PRESETS[p],
    model: modelFor(p),
    keyStore,
    timeoutMs: 90_000,
  });
}

// ---- run -------------------------------------------------------------------------------------

type Outcome =
  | { kind: 'card'; partOfSpeech: string | null; meanings: string[]; examples: Example[] }
  | { kind: 'rejected'; reason: string }
  | { kind: 'error'; error: string };

type WordResult = {
  word: string;
  ms: number;
  outcome: Outcome;
  moreExamples?: Example[] | string;
  sideInfo?: SideInfoSection[] | string;
};

const errorText = (e: unknown) =>
  e instanceof AiError ? `${e.kind}${e.detail ? `: ${e.detail}` : ''}` : String(e);

function toOutcome(reply: CardReply): Outcome {
  return reply.kind === 'card'
    ? {
        kind: 'card',
        partOfSpeech: reply.content.partOfSpeech,
        meanings: reply.content.meanings.map((m) => m.text),
        examples: reply.content.examples,
      }
    : { kind: 'rejected', reason: reply.reason };
}

async function runProvider(p: ProviderId): Promise<WordResult[]> {
  const client = clientFor(p);
  const results: WordResult[] = [];
  for (const [index, word] of words.entries()) {
    process.stdout.write(`  ${p} ${index + 1}/${words.length} ${word}\n`);
    const started = Date.now();
    const result: WordResult = { word, ms: 0, outcome: { kind: 'error', error: 'not run' } };
    try {
      const reply = await generateCardContent(client, {
        word,
        learningLanguage: learning,
        nativeLanguage: native,
        meaningsPerWord: 2,
        examplesPerCard: 3,
      });
      result.outcome = toOutcome(reply);
    } catch (e) {
      result.outcome = { kind: 'error', error: errorText(e) };
    }
    result.ms = Date.now() - started;

    if (index < extrasCount && result.outcome.kind === 'card') {
      const card = {
        word,
        learningLanguage: learning,
        nativeLanguage: native,
        meanings: result.outcome.meanings,
      };
      const existing = result.outcome.examples.map((e) => e.text);
      try {
        result.moreExamples = await requestWithRetry(
          client,
          buildMoreExamplesPrompt(card, existing),
          (t) => parseExamplesReply(t, { count: MORE_EXAMPLES_COUNT, existing }),
        );
      } catch (e) {
        result.moreExamples = `error: ${errorText(e)}`;
      }
      try {
        result.sideInfo = await requestWithRetry(
          client,
          buildSideInfoPrompt(card),
          parseSideInfoReply,
        );
      } catch (e) {
        result.sideInfo = `error: ${errorText(e)}`;
      }
    }
    results.push(result);
  }
  return results;
}

function summary(results: WordResult[]) {
  const errors: Record<string, number> = {};
  for (const r of results) {
    if (r.outcome.kind === 'error') {
      const kind = r.outcome.error.split(':')[0];
      errors[kind] = (errors[kind] ?? 0) + 1;
    }
  }
  const totalMs = results.reduce((sum, r) => sum + r.ms, 0);
  return {
    cards: results.filter((r) => r.outcome.kind === 'card').length,
    rejected: results.filter((r) => r.outcome.kind === 'rejected').length,
    errors,
    avgSeconds: Number((totalMs / results.length / 1000).toFixed(1)),
  };
}

function report(all: Record<string, WordResult[]>): string {
  const lines = [
    `# Model comparison: ${languageName(learning)} for ${languageName(native)} speakers`,
    '',
  ];
  lines.push(`Run: ${new Date().toISOString()}${dry ? ' (dry run, fake model)' : ''}`, '');
  lines.push(
    '| Provider | Model | Cards | Rejected | Errors | Avg seconds per word |',
    '|---|---|---|---|---|---|',
  );
  for (const p of providers) {
    const s = summary(all[p]);
    lines.push(
      `| ${p} | ${dry ? 'fake' : modelFor(p)} | ${s.cards} | ${s.rejected} | ${JSON.stringify(s.errors)} | ${s.avgSeconds} |`,
    );
  }
  for (const [i, word] of words.entries()) {
    lines.push('', `## ${i + 1}. ${word}`);
    for (const p of providers) {
      const r = all[p][i];
      lines.push('', `### ${p} (${(r.ms / 1000).toFixed(1)} s)`);
      if (r.outcome.kind === 'card') {
        lines.push(
          `*${r.outcome.partOfSpeech ?? 'no part of speech'}*`,
          ...r.outcome.meanings.map((m, n) => `${n + 1}. ${m}`),
        );
        lines.push(...r.outcome.examples.map((e) => `- ${e.text} / ${e.translation}`));
      } else if (r.outcome.kind === 'rejected') {
        lines.push(`Rejected: ${r.outcome.reason}`);
      } else {
        lines.push(`Error: ${r.outcome.error}`);
      }
      if (r.moreExamples) {
        lines.push('', '**More examples**');
        lines.push(
          ...(typeof r.moreExamples === 'string'
            ? [r.moreExamples]
            : r.moreExamples.map((e) => `- ${e.text} / ${e.translation}`)),
        );
      }
      if (r.sideInfo) {
        lines.push('', '**Learn more**');
        lines.push(
          ...(typeof r.sideInfo === 'string'
            ? [r.sideInfo]
            : r.sideInfo.map((s) => `- **${s.title}**: ${s.body}`)),
        );
      }
    }
  }
  return lines.join('\n') + '\n';
}

async function main() {
  console.log(
    `Comparing ${providers.join(', ')} on ${words.length} ${languageName(learning)} words${dry ? ' (dry run)' : ''}`,
  );
  const all: Record<string, WordResult[]> = {};
  for (const p of providers) {
    console.log(`\n${p}${dry ? '' : ` (${modelFor(p)})`}`);
    all[p] = await runProvider(p);
  }

  const dir = join(__dirname, 'output');
  mkdirSync(dir, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const base = join(dir, `compare-${learning}${dry ? '-dry' : ''}-${stamp}`);
  writeFileSync(`${base}.json`, JSON.stringify(all, null, 2));
  writeFileSync(`${base}.md`, report(all));

  console.log('\nSummary');
  for (const p of providers) console.log(`  ${p}:`, JSON.stringify(summary(all[p])));
  console.log(`\nRead the side-by-side report: ${base}.md`);
}

main().catch((e: unknown) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
