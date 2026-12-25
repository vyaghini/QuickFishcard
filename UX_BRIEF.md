# Gulp — UX Design Brief

Status: Draft v0.1. Derived from `SPEC.md` (v0.2). Where they disagree, SPEC.md wins.
Audience: the designer (or design tool) producing wireframes, a visual system and animation specs.

## 1. Product in one paragraph

Gulp is a spaced-repetition vocabulary app for language learners (iOS + Android). The user pastes a list of words and AI builds the flashcards. Practice is a quick flip-and-grade loop wrapped in a playful, Duolingo-like game layer. The mascot, **Gulp**, is a hungry blob-shaped fish that eats words.

## 2. Design goals

1. **Adding words feels instant and fun.** Paste, tap, watch Gulp eat. Under 10 seconds from opening the app to words being generated.
2. **Practice is a daily habit.** Sessions are short (2–5 minutes), forgiving, and end on a celebration.
3. **Every action has feedback**: motion, sound, haptics.
4. **One primary action per screen**, usable one-handed.
5. **Clarity over cleverness.** The learning content (word, examples, meaning) is always the most readable thing on screen.

## 3. Users

- Adults and teens learning one of 7 languages: English, Spanish, French, German, Italian, Portuguese, Polish.
- Comfortable enough with tech to get an API key from an AI provider (the biggest friction point, see 6.1).
- Motivated but busy. They use the app in short bursts, often one-handed, often on the move.

## 4. Mascot and visual direction

**Gulp**: a round, soft, blob-shaped fish with a big mouth and big eyes.
- **States to design**: idle (blinking, floating), hungry (mouth open, waiting), eating (gulps words in), happy, very happy (goal reached), sleepy (streak at risk or reminder), sad-but-kind (streak lost), thinking (waiting on the AI), error (confused).
- **Growth** (later version, not MVP): Gulp gets bigger and changes color across levels, with 5–6 stages. The MVP uses a single size and color.
- **Voice**: friendly, playful, never guilt-tripping.

**Look and feel**
- Bright, saturated palette; rounded shapes; chunky buttons; generous spacing.
- Light and dark themes. Gulp must read well on both.
- A water or bubble motif can carry through backgrounds and transitions, but must never reduce text legibility.
- Typography must handle Latin script with diacritics (Polish, Spanish, French, German, Portuguese, Italian) and stay readable at card sizes.

## 5. Global patterns

- **Navigation**: home-centered. Home has two big entry points (Practice, Add Words) and a settings entry. No tab bar is assumed. Propose whether a minimal bottom bar (Home / Cards / Settings) is better.
- **Scoring is difficulty-blind**: XP, streak, goal and levels depend only on cards reviewed, never on the rating chosen. Rating buttons are for scheduling, so keep their feedback neutral to mildly positive and never show a score for them.
- **Feedback language**: a correct or positive action gets a short sound, a haptic tap and a small animation. Heavier achievements (goal, level-up) get confetti and a Gulp animation.
- **Sound and haptics** can be switched off globally. Animations respect the OS reduce-motion setting by switching to simple fades.
- **Empty, loading and error states** are designed for every screen, with Gulp used consistently.
- **Offline**: practice works. Anything needing the AI shows a disabled state with a short explanation, never a dead end.
- **Accessibility**: dynamic text sizes, screen-reader labels on every control (especially the speaker buttons and rating buttons), minimum 44pt targets, contrast AA or better, no information carried by color alone.

## 6. Screens and flows

**MVP scope:** only the screens designed in `design/mockups/` ship in the MVP (see SPEC.md section 2a). The session summary, level-up and streak celebrations (6.7), and dedicated empty and error screens are later versions. Use the fallbacks in SPEC.md 2a for the MVP.

### 6.1 First-run onboarding
Purpose: get to a working AI connection with as little pain as possible, without making the user feel they're doing homework.

1. **Welcome**: Gulp introduces itself.
2. **Languages**: pick native language and learning language from the 8 supported.
3. **AI provider**: choose a provider (Google Gemini, OpenAI or OpenRouter).
4. **Get a key**: short plain-language explanation of what an API key is and why it's needed, a link out to the provider's key page, and a paste field.
5. **Test connection**: loading state, then a success celebration (or a specific, kind error).
6. **Optional**: daily goal and reminder times, with a sensible default.
7. **Land on Home** with Gulp hungry and a clear "Add your first words" prompt.

Design needs:
- A way to **skip** and come back later, with Home showing a gentle setup prompt.
- The "get a key" step is the highest drop-off risk. Treat it as a hero moment: a clear explanation, maybe a short illustrated walkthrough per provider.
- Never show the key in plain text after it is saved.

### 6.2 Home
- Gulp front and center, sized and colored for the user's level.
- **Streak** (flame), **XP and level** bar, **daily goal ring**.
- **Quick-add bar**: one line field with an Add button, above the goal ring. Placeholder "Type a word to feed Gulp". A small status line under it shows the last word added and its state (queued, ready, failed).
- Two primary buttons: **Practice** (with the due-card count) and **Add Words**.
- Secondary: browse cards, settings.
- States: new user (setup prompt), due cards waiting, nothing due ("Gulp is full"), goal complete, streak at risk (Gulp sleepy).

### 6.3 Add Words
Flow: **Input → Generating → (Review) → Done**

- **Input**: one large multiline field with a hint such as "One word per line or separated by commas." A Generate button. Optional paste-from-clipboard shortcut. Show how many words were detected.
- **Generating**: Gulp eats the words one by one as they are processed, with per-word status (waiting, done, failed). Allow the user to leave the screen without losing progress **[needs decision]**.
- **Review** (setting-controlled): a plain list of generated cards with no checkboxes and no per-row buttons, plus one Save button. Swiping a card left reveals a red Remove action (a full swipe removes it) and shows a 5-second Undo toast. A chevron on each card shows it is tappable. Tapping a card opens the full-screen **card editor** (word, part of speech, meanings, examples with translations; Cancel and Remove in the top bar; Regenerate card and Save at the bottom). Gulp reacts to saving.
- **Direct save** (the other setting value): skip review and show a summary toast with a link to the new cards.
- **Errors**: per-word failure stays in the input for retry. Distinct messages for bad key, no network, rate limit and malformed AI output.
- **Duplicates**: flag "already in your deck" and let the user skip or replace.
- **Offline**: input and Generate still work. Words are saved as pending and generated when the connection returns; say so in a short message.

### 6.3.1 Quick-add entry points
Three ways to add a single word without the Add Words screen, all ending in the same pending-card behavior. **MVP: the Home quick-add bar only.** The clipboard suggestion and the share sheet are later versions (screens are designed and kept for reference):
- **Home quick-add bar** (see 6.2).
- **Clipboard suggestion**: inside the quick-add field. Android pre-fills the copied word in a lighter suggestion color; iOS shows a small Paste chip in the empty field (iOS cannot read the clipboard without a system dialog). Tapping Add or the chip behaves like quick add. No separate banner.
- **Share sheet / text selection** from other apps: Gulp appears as a target in the OS share sheet (iOS) and in the text-selection menu (Android). After choosing it, a small confirmation shows "Added to Gulp. Cards are made when you open Gulp" with Gulp's happy pose, then returns to the reading app. Duplicate shows "Already in Gulp".
Design the Gulp share-sheet icon (a square app-style tile) so it is recognizable among other apps.

### 6.4 Practice
Flow: **Session → Card front → Card back → Rate → … → Summary**

- **Session chrome**: close button, progress bar, small streak/XP indicators.
- **Card front**: the word (large), N example sentences in the learning language, a speaker button for the word and one per example, and a clear "tap to flip" affordance.
- **Flip**: a satisfying 3D flip animation with a soft sound.
- **Card back**: meaning(s) in the native language, example translations, **More examples** button, **Learn more** button (side info), and three rating buttons: **Hard** ("I got it wrong or barely recalled it") / **Good** / **Easy**. Show the next interval on each button if it fits (for example "10m", "3d") **[designer to propose]**.
- **More examples / Learn more**: loading state (Gulp thinking), then content appears in place or in a bottom sheet. Cached after first fetch. Disabled offline with a short explanation.
- **Rating feedback**: each rating gets a different but consistent animation and sound. None should feel punishing, including Hard.
- **Summary**: cards reviewed, XP earned (no accuracy or difficulty score), streak status, goal progress. A celebration for goal completion or level-up. Clear next step (done, or "keep going" if more are due).
- **Empty**: nothing due, with Gulp resting and an invitation to add words.

### 6.5 Cards (browse and edit)
- Header with total count, search field with a Sort button beside it, and filter chips (All, Due, New, Problems with counts).
- Sort opens a bottom sheet: Date added, Due date, Last rating (Hard first or Easy first), Word. Each row shows its current direction (for example "Newest first"), and tapping the selected row again reverses it. Problems (pending and failed) stay pinned at the top.
- Rows: word, one-line meaning, status chip (Due now, in N days, New, Making card, Failed with Retry).
- Tap a row to open the card editor. Swipe left to remove, with a 5-second Undo toast.
- Empty state with Gulp and an Add Words button.
- Keep this screen simple. It is a utility, not the star.

### 6.6 Settings
Group into sections:
- **Languages**: native, learning
- **Cards**: meanings per word, examples per card, show example translations
- **Practice**: daily goal, new cards per day, repetition algorithm (v1 shows FSRS only)
- **Reminders**: list of times with add/remove, permission state
- **Feel**: sound, haptics
- **AI**: provider, model (default, or any model the user picks), API key (masked), Test connection, and a clear note that the user's words are sent to their chosen provider
- **Add words**: review before saving (toggle, bulk only) (the "offer to add copied words" toggle comes with the clipboard suggestion in a later version)
- **Data**: export and import a JSON backup
- **About**

### 6.7 Celebrations and system moments
Design as reusable components:
- Level-up (Gulp grows to the next stage)
- Daily goal reached
- Streak milestone (3, 7, 30, 100 days)
- Streak lost (kind, with encouragement)
- First card created
- Reminder notification art and copy tone

## 7. Content and tone

- Friendly, brief, active voice. Playful but never childish or guilt-tripping.
- Error messages say what happened and what to do next.
- Notification copy ideas to design around: "Gulp is hungry for 12 words 🐟", "Your 6-day streak is waiting".

## 8. Animation and sound inventory

| Moment | Animation | Sound |
|---|---|---|
| Card flip | 3D flip | soft whoosh |
| Rating: Hard / Good / Easy | three distinct, increasingly happy | three distinct |
| Words eaten | Gulp gobbles each word | gulp/chomp per word |
| Cards saved | Gulp happy burst | success chime |
| Goal ring fills | ring pulse, sparkles | rising chime |
| Level-up | Gulp grows, confetti | fanfare |
| Streak increase | flame flicker | short pop |
| Error | Gulp confused | soft low tone |

Every effect has a reduced-motion fallback and respects the sound and haptics toggles.

## 9. Deliverables requested

1. User flows for 6.1–6.7
2. Low-fidelity wireframes for all screens, including empty, loading and error states
3. Mascot sheet: states, growth stages, light/dark usage
4. Visual system: color tokens (light/dark), type scale (Latin with diacritics), spacing, radii, elevation, iconography, components (buttons, cards, inputs, sheets, toasts, progress ring, rating buttons)
5. High-fidelity mockups of Home, Add Words (all states), Practice (front, back, summary), Settings
6. Animation and sound spec (timings, easing, triggers, fallbacks)

## 10. Constraints for designers

- Build target is React Native (Expo). Prefer standard, widely supported components and animations that can be done with Reanimated or Lottie. Flag anything that would need heavy custom native work.
- Both iOS and Android. Follow platform conventions for system elements (permissions, share sheet, notifications), and keep custom styling for the app's own surfaces.
- Small phones (about 360×640 dp) through large phones. Tablets are out of scope for v1.
- Mascot and animation assets need to be exportable as Lottie or similar vector/animated formats, not video.

## 11. Open design questions

1. Bottom navigation bar vs. home-only navigation
2. Whether users can leave the Add Words screen while generation runs
3. Whether rating buttons show the next interval
4. How much side-information ("Learn more") is shown inline vs. in a bottom sheet
5. Gulp's color progression and naming for each growth stage
