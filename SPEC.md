# Gulp — Product & Technical Spec

Status: Draft v0.2. Input for UX design and for the later development plan.
Items marked **[Assumption]** were not confirmed in the interview. Items marked **[Open]** need a decision.
Repo/working name: QuickFishcard. Product name: **Gulp** (trademark and app store availability not yet checked).

## 1. Vision

A spaced-repetition flashcard app for language learners, in the same space as Anki, Quizlet and Gizmo. The differentiator is **effortless card creation**. The user pastes a list of words and the AI builds the cards. Practice is fun and game-like, in the spirit of Duolingo.

**Mascot: Gulp**, a hungry blob-shaped fish that eats words. Adding words is feeding it, and in later versions it grows and changes color as the user levels up (MVP: one size and color). Eating sounds and animations are the main feedback language. Gulp appears on Home, in the Add Words flow (eating the pasted words), in celebrations and in notifications.

Platforms: iOS and Android from a single codebase.

## 2. Scope

### In scope (v1)
- Home screen with fast access to Practice and Add Words
- Bulk word entry with AI-generated cards
- Flip-card practice with FSRS scheduling
- Text-to-speech for words and examples
- Gamification: streak, XP and levels, daily goal ring, sounds and animations
- Reminder notifications at user-configured times
- Settings (languages, content amounts, AI provider and key, and more)
- Local-only storage, with an architecture that allows cloud sync later

### Out of scope (v1)
- Cloud sync and accounts
- Multiple decks (v1 has one deck per language pair)
- Camera/OCR word capture
- Quiz-style exercises (multiple choice, typing)
- Social features and leaderboards
- Multiple SRS algorithms (designed for, not shipped)
- AI-generated TTS voices
- Monetization: v1 is free and the user brings their own API key. Revisit after the pilot. The AI provider interface leaves room for a hosted proxy later.

## 2a. MVP screen set

The MVP is exactly the screens designed in `design/mockups/` (live copy: https://claude.ai/artifact/Nz2Qh4mbX5ooZ5Ze7ubTGh):
- **Onboarding (6)**: welcome, languages, AI provider, get your key, connected, daily goal and reminders
- **Home**: with the quick-add bar
- **Add Words** and **Review generated cards** (swipe left to remove), **Edit card**
- **Practice**: card front and card back
- **My cards** and its **sort sheet**
- **Settings**: main list (two halves), AI provider, Reminders

**Not in the MVP, planned for later versions**: the clipboard suggestion (6.2.3, screens designed) and the share-sheet / text-selection add (6.2.2, screen designed); and, with no screens designed yet: practice session summary, level-up / streak / daily-goal celebrations, dedicated empty and error screens, level-based growth of Gulp (size and color stages), and the two-model option (a stronger model for Learn more). Decided for the MVP: Gulp has one size, and each AI provider uses one model for everything.

Minimal fallbacks so the MVP is still complete without those screens:
- **End of a practice session**: return to Home, where the streak, XP bar and goal ring update with their normal animations.
- **Level-up, streak and goal reached**: no full-screen celebration. Home shows the updated values, with a short Gulp animation and sound.
- **Nothing due**: the Practice button on Home is disabled and the line under Gulp says there is nothing to review.
- **No cards yet**: My cards shows one line of text and an Add Words button.
- **Errors**: shown inline (on the field, the card row or a toast), not as dedicated screens.

## 3. Tech Stack

| Concern | Choice | Rationale |
|---|---|---|
| Framework | Expo (React Native) + TypeScript | One codebase for both platforms. Concise, well-known code keeps development token cost low. |
| Navigation | Expo Router | File-based, little boilerplate |
| Local DB | `expo-sqlite` | Relational data, queries for due cards |
| Key storage | `expo-secure-store` | Keychain/Keystore for the API key |
| TTS | `expo-speech` | On-device, free, offline |
| SRS | `ts-fsrs` | Existing FSRS implementation |
| Animations | `react-native-reanimated` + Lottie | Card flip, confetti, streak flame, level-up |
| Sounds | `expo-audio` | Short effects (correct, flip, level-up) |
| Notifications | `expo-notifications` | Local scheduled reminders |
| Clipboard (later version) | `expo-clipboard` | Clipboard suggestion (6.2.3) |
| Share / text-selection intake (later version) | Expo config plugin (e.g. `expo-share-intent`, verify at planning time) | Receives shared text on iOS and Android (6.2.2). Needs a development build, not Expo Go. |
| AI client | Single OpenAI-compatible client (`fetch`) | Each of the three supported providers (OpenAI, Gemini via its compat endpoint, OpenRouter) has a fixed base URL in code, so the client needs only key + model. |

Exact libraries may change during planning. The constraint is to prefer maintained libraries over custom code.

## 4. Architecture

Goal: all persistence and AI access sit behind interfaces so storage can move to the cloud later without touching UI code.

```
UI (screens, components)
   │
Hooks / feature services   (addWords, getDueCards, reviewCard, ...)
   │
Repository interfaces      CardRepository, SettingsRepository, StatsRepository
   │                       ├─ SqliteRepository   (v1)
   │                       └─ CloudRepository    (future)
   │
Provider interfaces        AiProvider (OpenAiCompatibleProvider in v1)
                           Scheduler  (FsrsScheduler in v1; SM-2/Leitner later)
                           Speaker    (ExpoSpeaker in v1)
```

Rules:
- UI never imports SQLite, `fetch` or `expo-speech` directly.
- Every record has a stable client-generated UUID, `createdAt`, `updatedAt` and a soft-delete flag (`deletedAt`). This is groundwork for sync and conflict resolution.
- The scheduler is an interface so the algorithm can be swapped via settings later.
- Schema changes go through numbered migrations.

## 5. Data Model

**Card**
- `id` (uuid), `word`, `languageLearn`, `languageNative`
- `status`: `pending` | `ready` | `failed`, plus `errorMessage?`. Content fields are empty until `ready`. Pending and failed cards are never scheduled for practice.
- `meanings[]`: `{ text, partOfSpeech? }`, written in the native language
- `examples[]`: `{ text, translation }`, with `text` in the learning language and `translation` in the native language
- `extraExamples[]`: fetched on demand, cached
- `sideInfo`: etymology, usage notes, collocations, memory tips. Fetched on demand, cached. Nullable.
- `fsrs`: `{ due, stability, difficulty, reps, lapses, state, lastReview }`
- `lastRating?`: `hard` | `good` | `easy`, copied from the newest ReviewLog entry so the list can sort without joins. This is for sorting and display only and never affects XP or other scoring.
- `createdAt`, `updatedAt`, `deletedAt`

**ReviewLog**: `id`, `cardId`, `rating` (Hard/Good/Easy), `reviewedAt`, `fsrsSnapshot`. Used for stats and for rescheduling.

**Settings**
- `nativeLanguage`, `learningLanguage`
- `meaningsPerWord` (default 2)
- `examplesPerCard` (default 3)
- `showExampleTranslations` (default on)
- `srsAlgorithm` (v1: `fsrs` only)
- `dailyGoalCards`
- `reminderTimes[]`
- `soundEnabled`, `hapticsEnabled`
- `reviewBeforeSave` (see 6.2)
- AI config: `provider` (`gemini` | `openai` | `openrouter`), `model`. Base URLs are fixed per provider in a preset file, not user-editable. The **API key lives in secure storage, not in the DB**.

**Progress**: `xp`, `currentStreak`, `longestStreak`, `lastActiveDate`, `todayReviewCount` (plus the day it counts and the day the goal bonus was last paid). Level is not stored; it is derived from `xp`, so the two can never disagree.

## 6. Features

### 6.1 Home
- Greeting, streak flame, XP/level bar, daily-goal ring
- **Quick-add bar**: a one-line field with an Add button, always visible (see 6.2.1)
- Primary actions: **Practice** (shows due-card count) and **Add Words**
- Secondary: Settings, and a card list/search **[Assumption: simple list for browsing and editing]**
- Empty state for new users leads to the guided AI setup (6.9) and then Add Words
- Gulp is a single fixed size and color in the MVP. Level-based growth is a later version.

### 6.2 Add Words
1. A single multiline input. Words are separated by newline or comma.
2. Tap **Generate**. The app sends one batched request, or a few chunks for large lists, to the AI provider.
3. Progress UI while generating, with per-word status.
4. Review is **optional by setting**: the user can choose to review before saving or save immediately. **[Open]** One of the two modes will be removed after pilot usage, so build it as a single boolean setting.
   - Review mode: a plain list of the generated cards (no checkboxes, no per-row buttons), then one **Save** button. Swiping a card to the left reveals a red Remove action, and a full swipe removes it from the batch, with a 5-second Undo toast. Tapping a card opens the full-screen card editor (6.2.2a) for that card; saving or cancelling there returns to the list.

   **6.2.2a Card editor**: edits one card's content and does not call the AI: word, part of speech, meanings (edit, remove, add) and examples (sentence and translation, edit, remove, add). Top bar has Cancel and **Remove card**. The bottom has **Regenerate card** and **Save** (replaces the content with a fresh AI result, with a confirmation if the user has edited it by hand). Remove card drops it from the batch, or deletes it with undo when opened from My cards. The same editor is used from the My cards list.
   - Direct mode: cards are saved immediately, with a summary toast.
5. Failures are per word. Failed words stay in the input for retry.
6. Duplicates (same word, same language pair) are detected and skipped or flagged.
7. Offline: words are saved as `pending` and generated automatically when the connection returns (see 6.2.1).

### 6.2.1 Quick add (reading mode)
For adding a word while reading a book or article, with no confirmation screen.
- Always-visible single-line field and Add button on Home. Type a word, press Add (or the keyboard's return key).
- Saving is instant and does not wait for the AI. The word is saved as a `pending` card, the field clears and keeps focus, and Gulp eats the word.
- A background queue generates the card and sets it to `ready`. The queue runs one request at a time, in order, and retries on network recovery. It also works offline: words queue until a connection is available.
- Quick add always skips the review step, whatever the "review before saving" setting says. That setting applies only to bulk Add Words.
- Duplicate of an existing card: show a brief inline notice ("Already in your deck") and do not add it.
- A small status line under the field shows the last added word and its state (queued, ready, failed). Tapping it opens the card.
- Failed words (bad key, rate limit, malformed output) stay in My cards marked failed, with Retry and Edit. A persistent failure type such as a bad key also surfaces a banner on Home.
- Only one word per submission. Pasting a multi-word list into the quick-add field offers to hand it over to Add Words.

### 6.2.2 Add from other apps (share sheet and text selection) — later version, not in the MVP
For adding a word from a book or article app without opening Gulp.
- **iOS**: select a word, tap Share, choose Gulp (a Share Extension).
- **Android**: select a word and choose Gulp in the text-selection menu (`PROCESS_TEXT`), or use Share, choose Gulp (`SEND`).
- The extension only saves the text as a `pending` card in storage shared with the main app (iOS App Group, Android same-app storage), shows a brief "Added to Gulp" confirmation and returns the user to the reading app. It makes no AI call itself.
- Card generation then runs when Gulp next runs (opened, or background time the OS gives it). Pending cards are shown in My cards, so the user can see what is waiting. Set this expectation in the confirmation ("cards are made when you open Gulp").
- Input rules: trim whitespace and punctuation; accept 1 to 3 words as one card; a longer or multi-line selection opens Add Words prefilled instead of auto-adding. Apps that don't expose text selection to the share sheet (some e-reader apps) are a known limit.
- Duplicate: confirmation says "Already in Gulp" and nothing is added.
- Architecture: the database must be reachable from both the main app and the extension, so the SQLite file lives in the shared container, and queue processing is idempotent (UUIDs, status field).

### 6.2.3 Clipboard suggestion — later version, not in the MVP
Copied words are offered inside the quick-add field itself (no separate banner).
- When Gulp comes to the foreground, if the clipboard holds a short text (1 to 3 words, no URL or digits), the quick-add field offers it.
- **Android**: the field is pre-filled with the copied word, shown in a lighter "suggestion" color. Tapping Add adds it, typing replaces it. Android reads the clipboard without a prompt. The keyboard is not opened automatically.
- **iOS**: reading the clipboard shows an "Allow Paste" system dialog, so Gulp does not read it on open. It only checks that the clipboard contains text (this does not trigger the dialog) and shows a small **Paste** chip inside the empty field. Tapping the chip fills the field; the system notice appears only then, and the user can allow it permanently. If a paste-button control that avoids the notice is available through the chosen libraries, prefer it. Verify on a real device early.
- The last offered or dismissed value is remembered and not offered again. Clearing or typing over it dismisses the suggestion.
- Turn-off: Settings, "Offer to add copied words" (default on). Adding behaves exactly like quick add.

### 6.3 AI card generation
- Output is structured JSON, validated against a schema. Invalid output triggers one retry.
- Prompt inputs: word, learning language, native language, `meaningsPerWord`, `examplesPerCard`.
- Prompt rules: the most common usage first, natural example sentences, and a translation of each example into the native language.
- Prompts live in one file and are versioned.
- The user's word list is sent to their configured provider, so the Settings screen should say so.

### 6.4 Card

**Front**
- The word (large)
- N example sentences in the learning language
- 🔊 button for the word, and 🔊 per example, using on-device TTS in the learning language
- Tap to flip

**Back**
- Meaning(s) in the native language, plus example translations
- **More examples** button: on-demand AI call, cached on the card
- **Learn more** button: on-demand AI call that returns side info (etymology, usage notes, common mistakes, memory tricks), cached on the card
- Rating buttons: **Hard / Good / Easy**. "Hard" means "I got it wrong or barely recalled it". Mapping to FSRS: Hard → FSRS Again (counts as a lapse and the card is relearned soon), Good → FSRS Good, Easy → FSRS Easy. FSRS's own Hard grade is not used in v1.

### 6.4a My cards
A list of every card, reached from Home ("My cards").
- Header with the total card count and a search field (matches the word and the meanings).
- Filter chips: All, Due, New, Problems (pending and failed). Each chip shows its count.
- Each row shows the word, a one-line meaning and a status chip: **Due now**, **in N days**, **New** (never reviewed), **Making card** (pending) or **Failed** with Retry. Rows are sorted by the chosen sort (below), newest added first by default.
- **Sort** button next to the search field opens a bottom sheet with: **Date added** (newest first or oldest first), **Due date** (soonest first or latest first), **Last rating** (Hard first or Easy first) and **Word** (A to Z or Z to A). Tapping the selected option again reverses its direction. The chosen sort is remembered between sessions.
- Sort edge cases: cards that were never reviewed (New) go last under Due date and Last rating; pending and failed cards always stay at the top of the list regardless of sort, so problems stay visible.
- Tap a row to open the card editor (6.2.2a). Swipe left to remove with a 5-second Undo toast. Retry on a failed row re-queues generation.
- Empty state: Gulp with "Nothing here yet" and an Add Words button.
- Out of scope for v1: tags, bulk select.

### 6.5 Practice
- Session pulls due cards, plus new cards up to a daily cap **[Assumption: 20 new cards/day default, configurable]**
- Flip, then self-grade with three buttons, mapped to FSRS ratings as described in 6.4
- Each review is written to ReviewLog and the card is rescheduled immediately
- Progress bar, session summary (cards reviewed, XP earned)
- Works fully offline, except the on-demand AI buttons, which are disabled with a hint when offline

### 6.6 Gamification
- **XP**: a flat amount per card reviewed, with a bonus for completing the daily goal. The rating (Hard/Good/Easy) never affects XP, streak, goal progress or levels; it only drives FSRS scheduling. Amounts (tunable constants in one config file): 10 XP per card reviewed, +50 XP bonus once per day when the daily goal is completed. Level curve: reaching level N+1 from level N requires 100 × N XP (level 1→2 needs 100, 2→3 needs 200, and so on). Levels have no visual effect on Gulp in the MVP (growth is a later version).
- **Streak**: counts consecutive days with at least one review. Day boundary uses local time. A streak freeze is out of scope for v1.
- **Daily goal ring**: reviews today / `dailyGoalCards`.
- **Animations**: card flip, rating feedback, confetti on session or goal completion, streak flame, level-up.
- **Sounds**: flip, grade, completion, level-up. Global mute in settings.
- **Haptics** on ratings **[Assumption]**.

### 6.7 Notifications
- Local scheduled notifications at user-configured times of day (multiple allowed)
- Permission requested in context, not at first launch
- Copy is friendly and mentions streak or due count. Content is static at scheduling time **[Assumption]**.
- If the daily goal is already met, skipping that day's reminder is a nice-to-have **[Open]**

### 6.8 Settings
- Native language and learning language
- Number of meanings per word, and examples per card
- Show example translations (toggle)
- Repetition algorithm (v1 shows FSRS only, structured so more can be added)
- Daily goal, new cards per day
- Reminder times
- Review before saving (toggle, bulk Add Words only)
- Offer to add copied words (toggle, default on) — later version, with the clipboard suggestion
- Sound and haptics
- **AI provider**: provider (Gemini, OpenAI or OpenRouter), model (the provider's default, or any model the user picks from the provider's list or types in), API key (masked), and a **Test connection** button
- Data: export/import as a single versioned JSON file (cards, review logs, progress, settings; never the API key)

### 6.9 First-run onboarding (guided AI setup)
1. Pick native language and learning language (see 8, Localization).
2. Pick an AI provider preset: OpenAI, Google Gemini or OpenRouter. There is no custom-URL option in v1, so local models (for example Ollama) are not supported.
3. Each preset shows a link to that provider's API key page and short instructions.
4. Paste the key, then **Test connection**. Success is celebrated by Gulp.
5. Each preset has a default model (the provider's best-quality tier), which the user can change in Settings.
6. Onboarding can be skipped and resumed from Settings. Practice and browsing work without a key.

## 7. UX Direction

- Playful, bright and encouraging, in the spirit of Duolingo. Rounded shapes, bold colors, and Gulp the fish as the mascot.
- Every meaningful action has feedback in the form of motion, sound or haptics.
- Large tap targets, one primary action per screen, usable one-handed.
- Light and dark themes **[Assumption]**.
- Accessibility: dynamic text size, VoiceOver/TalkBack labels, and animations that respect reduced-motion.
- Screens to design: Onboarding/first-run, Home, Add Words (input, generating, review), Practice (front, back, session summary), Card list/detail/edit, Settings, Level-up/streak celebrations.

## 8. Non-Functional Requirements

- **Privacy**: no backend and no analytics in v1. Data leaves the device only as requests to the user's chosen AI provider.
- **Security**: the API key is stored only in secure storage and never logged.
- **Performance**: opening Practice takes under 300 ms from a local query. Animations run at 60 fps on mid-range devices.
- **Offline**: everything except card generation and on-demand AI content works offline. Words added offline are queued as `pending` and generated when the connection returns.
- **Cost**: the user pays their own AI usage. Batch requests and cache all generated content to keep it low.
- **Error handling**: bad key, network failure, rate limit and malformed AI output each get a specific, friendly message.
- **Localization**: UI in English for v1 **[Assumption]**. Supported languages for v1 (any pair, native and learning): English, Spanish, French, German, Italian, Portuguese, Polish. All are left-to-right; RTL support is out of scope for v1.
- **TTS availability**: Polish and other voices depend on what is installed on the device. Detect missing voices and show a hint instead of failing silently.

## 9. Future (architect for, don't build)

- Cloud sync and accounts through a `CloudRepository`
- Multiple decks
- Additional SRS algorithms (SM-2, Leitner) chosen in settings
- Native Anthropic/Gemini adapters
- AI-generated TTS voices
- Quiz exercise types
- Camera/OCR capture
- Streak freezes, achievements, leagues

## 10. Open Questions

Decided:
- **Default models**: each provider preset defaults to that provider's best-quality tier, not the cheapest. Exact model IDs are verified against provider docs at planning time and stored in one preset file so they are easy to update. Users can override the model in Settings.
- **Export/import**: a single versioned JSON file containing cards, review logs, progress and settings. The API key is never included. Saved or shared through the OS share sheet.
- **Review mode**: both modes ship as one boolean setting. The pilot decides which is kept.

Still open:
1. Trademark and app store clearance for "Gulp". A quick web search found no language-learning app or trademark named Gulp, but it was not conclusive (the name is also a well-known JavaScript build tool). Check the USPTO database and both app stores directly, and get legal advice before committing to the name.
2. Monetization after the pilot, since a bring-your-own-key model limits mainstream appeal.
