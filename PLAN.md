# Gulp — MVP Development Plan

Status: Draft v0.1. Built from `SPEC.md` and `UX_BRIEF.md` (they win on any disagreement). Screens are in `design/mockups/` (live copy: https://claude.ai/artifact/Nz2Qh4mbX5ooZ5Ze7ubTGh).

Sizes are relative effort: **S** (under a day), **M** (a day or two), **L** (several days). They are guesses, not commitments.

## 1. Principles

**Platform order:** Android first (free to develop and test), iPhone later in M7. All code stays cross-platform: no Android-only APIs, and no iOS-hostile choices. Only testing and release work is deferred for iOS.

1. **Vertical slices, logic first.** Build and test the pure logic (AI client, scheduler, XP and streak, queue) before screens. Screens then become thin.
2. **Interfaces from the spec, nothing more.** `CardRepository`, `SettingsRepository`, `StatsRepository`, `AiProvider`, `Scheduler`, `Speaker`. UI never imports SQLite, `fetch` or `expo-speech` (SPEC 4).
3. **Shared UI kit before screens.** Build the small component set once (Button, Card, Chip, Toggle, Header, Row, Sheet, Toast, Field). Every screen is then composed from it, which keeps code and token cost low.
4. **Small tasks.** Each task is one reviewable change with its own "done when". Work one task at a time and commit after each.
5. **Platform risks first.** Anything that can change the architecture (for example which TTS voices exist per language) is spiked in M0.

### Keeping coding-phase token use low
- Add a short `CLAUDE.md` (stack, folder layout, naming, commands, the interface list) in M0 so the context never has to be rediscovered.
- Point each task at the relevant spec section and mockup file, not the whole spec.
- Pure logic gets unit tests, so fixes do not need device runs.
- Reuse the UI kit; never restyle per screen. Colors, spacing and type live in one theme file.
- Generate screens from the mockup HTML (`design/mockups/*.dc.html`) by translating its structure and styles into kit components, not by redesigning.

## 2. Architecture and layout

```
src/
  app/                  Expo Router routes (thin: one file per screen; the SDK 58 template keeps routes under src/app)
  domain/               types: Card, ReviewLog, Settings, Progress, enums
  data/
    db.ts               open DB, run migrations
    migrations/         numbered SQL files
    repositories/       Sqlite*Repository implementing the interfaces
  services/
    ai/                 AiProvider, presets (gemini/openai/openrouter), prompts, schema validation
    generation/         generate-card, queue processor (pending to ready/failed)
    scheduler/          FsrsScheduler (Hard maps to FSRS Again)
    speech/             ExpoSpeaker + voice availability check
    gamification/       xp, level, streak, goal (pure functions)
    notifications/      reminder scheduling
    backup/             export / import JSON
  ui/                   theme tokens, kit components, Gulp mascot SVG, sounds
  features/             hooks and screen logic per feature (home, add, review, practice, cards, settings, onboarding)
design/                 mockups (reference only)
```

**Data tables:** `cards` (with `status`, `lastRating`, FSRS columns, soft delete), `review_logs`, `settings` (key-value), `progress`. Every row has a client UUID, `createdAt`, `updatedAt`, `deletedAt`. The API key is in `expo-secure-store`, never the database.

**Fixed per provider in a preset file:** base URL, default model, key-page link and key instructions. One model per provider in the MVP.

## 3. Milestones

### M0 Foundations and risk spike (size M)

| # | Task | Size | Done when |
|---|---|---|---|
| 0.1 | Create Expo TypeScript project, Expo Router, ESLint/Prettier, Jest, strict TS | S | `npm test` and lint run clean on a hello screen |
| 0.2 | Add `CLAUDE.md` (stack, layout, conventions, commands, interfaces) | S | file exists and matches this plan |
| 0.3 | Android development build (local with Android Studio and an emulator or USB phone; EAS cloud build is the alternative) | M | app runs on an Android emulator or real Android phone as a development build, not only Expo Go |
| 0.4 | Theme tokens (colors from the mockups, type scale, spacing, radii), Nunito font | S | one `theme.ts`, used by the kit |
| 0.5 | UI kit v1: Button (blue, green, outline), Card, Chip, Toggle, Stepper, Header, Row/Group, Field, Sheet, Toast | M | a kit preview screen shows all components in light and dark |
| 0.6 | Gulp mascot component (SVG poses: idle, hungry, happy, plus a thinking/error pose) | S | `<Gulp pose="hungry" size={...}/>` renders on both platforms |
| 0.7 | SQLite open and numbered migrations; first migration creates tables | M | app starts, migrations run once, repeat start is a no-op |
| 0.8 | **Spike: voices.** List on-device voices for the 7 languages on both platforms; confirm detection of a missing voice | S | table of available voices per language, hint behavior defined |

**Exit criteria:** the app builds on both platforms as a development build and the UI kit exists. Keep all persistence behind the repository interfaces so the database location can move later (for example for a share extension in a later version).

### M1 Core engine, no screens (size L)

| # | Task | Size | Done when |
|---|---|---|---|
| 1.1 | Domain types and repository interfaces; `SqliteCardRepository`, `SqliteSettingsRepository`, `SqliteStatsRepository` | M | CRUD, soft delete, filters and sort queries covered by tests |
| 1.2 | `AiProvider` OpenAI-compatible client with the 3 presets, key from secure store, timeouts, error types (bad key, no network, rate limit, bad output) | M | mocked-fetch tests for each error type |
| 1.3 | Versioned prompts and JSON schema; response validation with one retry | M | invalid output triggers exactly one retry; valid output yields a typed card |
| 1.4 | `generateCard(word)` for meanings, examples and translations; `moreExamples(card)` and `sideInfo(card)` on demand, cached on the card | M | cached results are not re-requested |
| 1.5 | Generation queue: saves `pending`, processes one at a time in order, retries on connectivity, marks `failed` with an error | L | queue survives app restart; offline adds finish when online; idempotent (safe if run twice) |
| 1.6 | `FsrsScheduler` wrapping `ts-fsrs`; Hard to Again, Good, Easy; due-card query | M | review updates due date; Hard counts as a lapse |
| 1.7 | Gamification pure functions: XP (10 per card, +50 goal bonus once a day), level curve (100 x N), streak with local day boundary, goal ring | M | tests for day rollover, double-goal bonus, level boundaries |
| 1.8 | **Model comparison script** (outside the app): run 20 words across providers' balanced models and print the cards | S | outputs saved for review; defaults chosen from them |

**Exit criteria:** from a test script, a word goes from pending to a valid card, is scheduled, reviewed and scored, with no UI.

### M2 Onboarding and Settings (size L)

| # | Task | Size | Done when |
|---|---|---|---|
| 2.1 | Settings store hooks; secure key storage | S | key never appears in DB or logs |
| 2.2 | Onboarding 1 to 3 (welcome, languages, provider) | M | matches mockups; choices saved |
| 2.3 | Onboarding 4 and 5 (get key, test connection, connected) | M | real test call; each error type shows its own message |
| 2.4 | Onboarding 6 (goal and reminders) and skip/resume | M | skipping at any step is possible and resumable from Settings |
| 2.5 | Settings main list: languages, cards, practice, feel, adding words, data, about | M | every row reads and writes its setting |
| 2.6 | Settings: AI provider screen (model pick or type, replace key, test, remove key) | M | model picker lists provider models or accepts typed text |
| 2.7 | Reminders: scheduling with `expo-notifications`, permission in context, preview | M | notification fires at set times on a real device |

### M3 Adding words (size L)

| # | Task | Size | Done when |
|---|---|---|---|
| 3.1 | Home screen shell: Gulp, streak, XP bar, goal ring, Practice and Add Words buttons, My cards and Settings links, disabled Practice when nothing due | M | matches the mockup with real data |
| 3.2 | Quick-add bar on Home: add saves `pending` instantly, clears, keeps focus, status line (queued, ready, failed), duplicate notice | M | adding 5 words in a row never blocks; works offline |
| 3.3 | Add Words screen: multi-word input, detection count, duplicate skipping, progress per word | M | bulk add goes through the same queue |
| 3.4 | Review screen (when the setting is on): list, swipe left to remove with Undo, Save | M | Save commits; swipe removal is undoable for 5 s |
| 3.5 | Edit card screen: word, part of speech, meanings, examples with translations; Remove (top), Regenerate and Save (bottom) | L | edits persist; regenerate asks first if the card was hand-edited |
| 3.6 | Gulp eating animation and sound on add | S | respects sound and reduce-motion settings |

### M4 Practice (size L)

| # | Task | Size | Done when |
|---|---|---|---|
| 4.1 | Practice session: pull due cards plus new cards up to the daily cap; progress bar; close | M | order and caps match the spec |
| 4.2 | Card front: word, examples, speaker buttons (on-device TTS), tap to flip | M | flip animation; missing voice shows a hint |
| 4.3 | Card back: meanings, translations, More examples, Learn more, Hard / Good / Easy with next-interval labels | L | on-demand content is cached; offline disables with an explanation |
| 4.4 | Rating writes `review_logs`, reschedules, updates `lastRating`, XP, streak and goal | M | no rating affects XP; everything survives app kill mid-session |
| 4.5 | End of session fallback: return to Home with updated values and a short animation | S | per SPEC 2a |
| 4.6 | Rating sounds, haptics, feedback animations | S | three distinct, neutral-to-positive reactions |

### M5 My cards (size M)

| # | Task | Size | Done when |
|---|---|---|---|
| 5.1 | List with search and filter chips (All, Due, New, Problems) with counts | M | counts match queries |
| 5.2 | Status chips, Retry for failed, pending shown | S | Retry re-queues |
| 5.3 | Sort sheet: Date added, Due date, Last rating, Word; tap to reverse; remember choice; Problems pinned on top | M | edge cases per SPEC 6.4a |
| 5.4 | Tap to edit, swipe to remove with Undo | S | reuses 3.5 and 3.4 components |
| 5.5 | Empty state fallback | S | text and Add Words button |

### M6 Polish and release (size L)

| # | Task | Size | Done when |
|---|---|---|---|
| 6.1 | Export and import JSON (versioned; no API key) | M | round-trip test: export, wipe, import gives identical data |
| 6.2 | Accessibility pass: labels, text sizes, 44pt targets, contrast, reduce motion | M | TalkBack walk-through of the main flow (VoiceOver is checked in M7) |
| 6.3 | Offline pass: every offline state has a clear message | S | airplane-mode walk-through |
| 6.4 | Sounds and final animation tuning; mascot final art, if available | M | all moments from the UX brief table |
| 6.5 | App icon, splash, store listings, privacy text (words go to the chosen provider) | M | ready for submission |
| 6.6 | Android release build (APK/AAB) and Play internal testing; pilot | M | installable by testers on Android |

## 4. Order and dependencies

M0 then M1. M2 needs M1.2 and M1.3. M3 needs M1.5 and M2.1. M4 needs M1.6, M1.7 and M3.1. M5 reuses M3.4 and M3.5. M6 runs last, though 6.1 (backup) can start any time after M1.

Suggested build order: **M0, M1, M2, M3, M4, M5, M6.** A usable end-to-end path (add a word, practice, see progress) exists at the end of M4, so the pilot can start before M5 and M6 if you want early feedback.

## 5. Testing

- **Unit (Jest):** AI client and prompt validation (mocked), queue, scheduler mapping, gamification, sorting and filtering, backup round-trip.
- **Component (React Native Testing Library):** kit components, review swipe and undo, quick-add behavior.
- **Manual device checklist** (per release): notifications, TTS for each language, airplane mode, app killed mid-queue.
- **AI quality:** the comparison script from 1.8, re-run when defaults change.

## 6. Risks

| Risk | Impact | Mitigation |
|---|---|---|
| AI returns bad JSON or weak content in some languages | Bad cards | Schema validation plus retry; Regenerate; comparison script; later a stronger Learn more model |
| TTS voices missing for Polish and others | Silent speaker buttons | Detect and show a hint (M0.8) |
| Provider prices, limits and model IDs change | Wrong defaults | Presets in one file; verify against docs before release |
| Name "Gulp" not cleared | Rebrand late | Check trademark and store availability before store listing work (6.5) |

## 7. Decisions needed before or during M0

1. **Model IDs per provider:** verify against current provider docs; choose the balanced tier from the comparison script (1.8).
2. **Android package name and a Google Play developer account** (needed for 6.6; Play charges a one-time registration fee). Apple developer account and iOS bundle ID are only needed for M7.
3. **Trademark and store availability check for "Gulp".**
4. **Mascot final art:** the SVG placeholder is used until an illustrator replaces it (6.4).
5. **Sound effects:** pick or license a small set (flip, rating x3, add/eat, goal).

### M7 iOS release (later, after the Android MVP)

Needs Xcode (or EAS cloud builds), an Apple Developer account and an iOS bundle ID. The code is shared; this milestone is verification and release work.

| # | Task | Size | Done when |
|---|---|---|---|
| 7.1 | iOS development build; run the full flow on a real iPhone | M | all MVP flows work |
| 7.2 | iOS-specific checks: TTS voices per language, notification permission, keyboard and safe areas, secure-store | M | checklist passes |
| 7.3 | VoiceOver pass; text sizes and contrast | S | main flow usable with VoiceOver |
| 7.4 | iOS app icon, splash, App Store listing and privacy details | M | ready for submission |
| 7.5 | TestFlight build and pilot | M | installable by testers |

## 8. Out of the MVP (see SPEC 2a)

Clipboard suggestion and the share-sheet / text-selection add (SPEC 6.2.2 and 6.2.3), session summary and celebration screens, dedicated empty and error screens, level-based growth of Gulp, two-model option, cloud sync, multiple decks, other SRS algorithms, custom or local AI endpoints, tablets.
