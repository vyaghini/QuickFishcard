# Gulp

Spaced-repetition vocabulary app (iOS + Android, Expo). The user adds words, an AI makes the cards, practice is a game-like flip-and-grade loop. Mascot: Gulp, an orange fish that eats words. Repo name is QuickFishcard.

@AGENTS.md

## Read these, don't guess

- `SPEC.md`: what to build (source of truth; section 2a is the MVP scope)
- `PLAN.md`: milestones and tasks, each with a "done when" (work one task at a time)
- `UX_BRIEF.md`: design intent. `design/mockups/*.dc.html`: one file per screen, to translate into components (reference only, they do not run)

If code and docs disagree, SPEC.md wins. Do not build anything listed as "later version" in SPEC.md 2a.

## Commands

Use Node 22: `nvm use` (the repo has `.nvmrc`; the machine default is Node 16).

- `npm test`: Jest (jest-expo + React Native Testing Library; `test-renderer`, not `react-test-renderer`)
- `npm run lint`, `npm run typecheck`, `npm run format`
- Install packages with `npx @expo/agent-cli install <pkg>`, never `npm install <pkg>`
- Android builds need: `export ANDROID_HOME=/opt/homebrew/share/android-commandlinetools` and `export JAVA_HOME=$HOME/.sdkman/candidates/java/17.0.4-tem` (SDK platform 36 and build-tools 36.0.0 are installed with Homebrew). Check the phone with `adb devices`; run the app with `npx expo run:android`.
- `npm run compare -- --lang es`: compares the AI providers on 20 words (needs GEMINI_API_KEY, OPENAI_API_KEY, OPENROUTER_API_KEY in the environment; `--dry` runs with a fake model). Reports go to `scripts/output/` (git-ignored).
- Before finishing a task: lint, typecheck and tests must all pass

## Layout

```
src/app/            Expo Router routes (thin, one file per screen)
src/domain/         types (Card, ReviewLog, Settings, Progress)
src/data/           db + numbered migrations, Sqlite*Repository
src/services/       ai, generation (queue), scheduler, speech, gamification, notifications, backup
src/ui/             theme tokens, kit components, Gulp mascot, sounds
src/features/       hooks and screen logic per feature
```

Create folders when a task needs them. Tests sit next to the code in `__tests__/`.

## Rules

- UI never imports SQLite, `fetch` or `expo-speech`. It uses the interfaces: `CardRepository`, `SettingsRepository`, `StatsRepository`, `AiProvider`, `Scheduler`, `Speaker`.
- Every record has a client UUID, `createdAt`, `updatedAt`, `deletedAt` (soft delete). Schema changes are numbered migrations.
- The API key lives only in `expo-secure-store`: never in the database, logs, backups or errors.
- Colors, spacing and type come from the theme file. Build screens from the UI kit; don't restyle per screen.
- Strict TypeScript, no `any`. Pure logic (AI parsing, queue, scheduling, scoring, sort/filter) gets unit tests.
- No custom native code. Use Expo SDK libraries and config plugins.

## Domain rules that are easy to get wrong

- Ratings are **Hard / Good / Easy**. Hard maps to FSRS Again (a lapse). FSRS Hard is not used.
- XP, streak, goal and levels never depend on the rating: 10 XP per card, +50 once a day when the goal is reached, level N to N+1 needs 100 x N XP.
- Adding a word saves a `pending` card instantly. A queue generates it later (one at a time, works offline, survives restarts). Quick add skips review; "review before saving" applies only to bulk Add Words.
- Providers: Gemini, OpenAI, OpenRouter only. One model per provider; base URLs are fixed in a preset file. Model IDs must be checked against the provider docs, never taken from memory.
- Pending and failed cards are never scheduled for practice and stay pinned at the top of My cards.
- Languages: English, Spanish, French, German, Italian, Portuguese, Polish (all left-to-right).

## Platforms

Android first, iPhone later (PLAN.md M7). Write cross-platform code, but only run and test on Android for now.

## Working style

- Small, reviewable changes. Commit and push only when asked.
- Expo's APIs change between SDK versions: check the docs for SDK 58 before using an API you are not sure about.
