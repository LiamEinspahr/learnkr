# LearnKR — Architecture Overview

A private, single-user Korean-language study app. It combines ordinary study tooling
(vocabulary table, grammar notes, categories, resources, Hangul character reference) with
a **sentence generation engine** that composes grammatically correct Korean sentences from
configurable patterns, a morpheme lexicon, and rule-driven morphology.

The engine is roughly 40% of the code and essentially all of the interesting design. The rest
of the app is a conventional React + Firestore CRUD shell.

---

## 1. Stack and tooling

| Concern | Choice |
|---|---|
| Framework | React 19, function components + hooks only |
| Build | Vite 8, TypeScript ~6.0 (`tsc -b && vite build`) |
| Routing | react-router-dom 7, `BrowserRouter`, flat route table in `App.tsx` |
| Backend | Firebase — Auth (Google popup) + Firestore. No custom server. |
| Hosting | Firebase Hosting, SPA rewrite `**` → `/index.html`, serves `dist/` |
| Styling | CSS Modules per component (`X.module.css`) + two globals |
| Rich text | TipTap 3 (Daily Notes editor only) |
| Admin scripts | Node ESM `.mjs` under `scripts/`, `firebase-admin` |
| Tests | No test framework. Hand-rolled assertion scripts run through Vite SSR + Node. |

**Module style:** ESM, `verbatimModuleSyntax` on — so `import type { … }` is mandatory for
type-only imports. Default exports were deliberately removed from the engine (commit
`f9b9281`); engine modules use named exports, while React page/component modules keep
`export default`.

### Commands

```bash
npm run dev            # Vite dev server
npm run build          # tsc -b && vite build
npm run lint           # eslint
npm test               # every engine and flashcard suite (no emulators needed)
npm run test:emulator  # the suites that need the Firestore + Auth emulators; starts and stops them
node scripts/runSuites.mjs hangul fsrs   # any suites or groups by name; --list shows them all
```

`scripts/runSuites.mjs` is the one list of suites, each with a name and a group (`engine`,
`flashcards`, `emulator`, `batches`, `audits`). It bundles everything requested in one Vite SSR
build into `.engine-test/`, runs each suite in its own Node process, and ends with a pass/fail
summary; one failing suite does not stop the others. The older `engine:test:*` and
`flashcards:test:*` npm scripts remain as one-line aliases to it.
`scripts/engine-test.vite.config.mjs` exists only for that build.

### Local vs production Firebase

`src/lib/firebase.ts` picks emulators automatically: **any hostname that is not
`learnkr-3f4f5.web.app` / `.firebaseapp.com` connects to local emulators** (Auth `:9099`,
Firestore `:8080`, UI `:4000`). So `localhost` dev always runs against emulator data, and the
"already connected" error on hot reload is swallowed by `ignoreAlreadyConnectedError`.

---

## 2. Repository layout

```
src/
  main.tsx                  # ReactDOM root → StrictMode → BrowserRouter → App
  App.tsx                   # auth gate + route table
  global.css, index.css     # CSS custom properties (dark theme), shared .page/.card

  components/               # shared, page-agnostic UI
    modal/                  # generic Modal (Escape, backdrop, header/body/footer slots)
    primary-header/         # top nav
    secondary-header/       # per-page toolbar
    search-bar/

  config/authConfig.ts      # ALLOWED_EMAIL — the whole authorization model

  lib/firebase.ts           # app/auth/db singletons + emulator wiring
  lib/seededRandom.ts       # string-seeded randomness, shared by engine and flashcards
                            #   (the engine never imports from flashcards)

  services/                 # one module per Firestore collection; no React inside
    authService.ts vocabularyService.ts notesService.ts categoriesService.ts
    dailyNotesService.ts resourcesService.ts engineService.ts firestoreUtils.ts

  types/                    # app-level domain types (NOT engine types)
    VocabWord.ts Column.ts HonorificLevel.ts ProficiencyLevel.tsx ResourceCategory.ts
    notes/                  # discriminated union of 7 note kinds

  pages/<name>-page/        # one folder per route (see §6 for the convention)

  engine/                   # the sentence engine — see §4
    structure/              # data model (nouns)
    cycle/                  # the pipeline (verbs)
    hangul/                 # pure Hangul syllable math
    defaults/               # everything shipped: the default structure (lexicon, patterns,
                            #   profiles, templates) and the Korean alteration rules
    test-data/              # executable test suites and their test-only fixtures

  flashcards/               # Anki-model flashcards + FSRS scheduling — see §10
    structure/              # notetype, note, card, review log, deck (nouns)
    cycle/                  # fsrs/, scheduling/, template/, engine/ (verbs)
    defaults/               # built-in notetypes, decks, default preset
    vocabulary/             # vocabulary table ↔ notes, legacy migration
    test-data/              # executable suites (flashcards:test:*)

scripts/                    # one-off firebase-admin maintenance scripts
```

**Naming convention that carries meaning:** inside `src/engine/`, `structure/` holds inert
data classes and types; `cycle/` holds the things that *do* something. A file's directory tells
you whether it has behaviour.

---

## 3. Auth, authorization, and the data model

### Auth
Single-user by construction. `App.tsx` subscribes to `listenToAuthChanges`, and:
- no user → `<LoginPage />` (Google popup sign-in)
- user whose `email !== ALLOWED_EMAIL` → hardcoded "Access denied" screen
- otherwise → the app

This is client-side only. Real enforcement is `firestore.rules` (wired into `firebase.json`):
only the owner's verified account may read or write, and only under `users/{uid}`.

### Firestore shape

Everything is namespaced under the user document. Document ids are stringified numeric ids
(the app generates ids as `Date.now()`-ish numbers), except the engine which uses one fixed doc.

```
users/{uid}/vocabularyWords/{wordId}
users/{uid}/notes/{noteId}
users/{uid}/dailyNotes/{noteId}
users/{uid}/categories/{categoryId}
users/{uid}/resourceCategories/{categoryId}
users/{uid}/engineConfig/current                  ← the engine config, minus patterns
users/{uid}/engineConfig/current/patterns/{id}    ← one document per pattern, with its list position
```

The engine config is edited as a whole and must stay consistent, so a save writes it in one
batch (atomic below 450 writes, which an ordinary save never approaches). Patterns were split out
because Firestore caps every document at 1 MiB on every plan, and they had grown to over half of
it; see §4.8.

### Service layer contract

Every service module is a thin, React-free wrapper: build a `doc`/`collection` ref from
`userId`, `getDocs`/`setDoc`/`deleteDoc`, and pipe reads through
`normalizeFirestoreDates()` (`firestoreUtils.ts`), which recursively converts Firestore
`Timestamp` → JS `Date` so the rest of the app never sees a Timestamp.

`engineService.ts` is the exception in size: it owns explicit `serializeX` / `deserializeX`
functions per engine type, plus **all backwards-compatibility migration for stored configs**
(see §4.8).

---

## 4. The Engine

### 4.1 The mental model

A sentence is produced by filling **slots** in a **pattern** with **morphemes** from a lexicon,
then running **alteration** rules that conjugate verbs and attach particles, then rendering
Korean and English **templates**.

```
EnginePattern
  koreanTemplate:  "{person}{topicParticle} {drink}{objectParticle} {verb}"
  englishTemplate: "{person} {verb} {drink}"
  slots: [ EngineSlot, … ]        ← declarative constraints, one per {placeholder}

EngineMorpheme[]  (the lexicon: 커피 / 먹다 / 저 / 잔 …)
EngineAlterationDefinition[]  (conjugations, particles, endings — data, not code)
EngineGenerationProfile[]     (context filters: "café, polite, past tense")
```

Templates use `{slotId}` placeholders. `EngineRenderer` substitutes them; an excluded slot
renders as `""` and spacing is normalized afterwards.

### 4.2 The pipeline — `src/engine/cycle/`

Four classes, called in a strict order:

```
EngineGenerator          ← entry point; picks pattern, rolls variants
   └─ EngineOrchestrator ← resolves slots → morphemes (the fold)
        └─ EngineAlteration ← mutates the resolved Korean (conjugation/particles)
   └─ EngineRenderer     ← substitutes into templates, normalizes spacing
   → EngineOutput
```

Each stage is injected, with the obvious default: the generator takes its orchestrator and
renderer, and the orchestrator takes a factory for its alteration pass
(`EngineAlterationPassFactory`, called with each generation's rules). A pass is anything with
`alterResolvedSlots`, so a second pass, such as English after Korean, needs no orchestrator change.

The random source is per generation, never stored: `options.random` on either generate method
(default `Math.random`) is passed down to every draw, and into the orchestrator's fold context.
A seeded call is therefore repeatable whatever ran before it, which is what lets a flashcard's
question and answer sides show the same sentence.

**`EngineGenerator`** (`generateFromStructure` / `generateFromPatternId`)
1. Bail if the structure is disabled.
2. Resolve the active `EngineGenerationProfile` by id, if one was passed. With none, a stand-in
   profile built from the structure's `variantGroups` rolls `speechLevel` and `tense` only, so
   "No profile" still gets a pronoun and an ending that agree. It narrows nothing else, and a
   structure with neither group gets no profile at all.
3. Pick a pattern — random enabled, narrowed by the profile. *If the profile narrows to zero
   patterns it falls back to the unfiltered set*: an over-tight profile should yield a less apt
   sentence, never no sentence.
4. **`rollVariants(profile)` — the single random decision that matters.** One value per variant
   group (e.g. `{ speechLevel: "polite", tense: "past" }`), rolled once, before anything
   resolves. Everything downstream *reads* this rather than rolling for itself, which is what
   makes 저는 … 먹어 (humble pronoun + casual ending) structurally unrepresentable.
5. Delegate to orchestrator → alteration → renderer, wrap in `EngineOutput`.

**`EngineOrchestrator.resolvePattern`** — a **fold, not a map**. Each slot is handed a
`SlotResolutionContext` carrying what earlier slots already resolved to, because linked
agreement and dependency checks need to read backwards. Per slot, `resolveSlot` runs these
gates in order:

1. `areSlotDependenciesMet` — `requiresSlotId` present? `linkedSlotId` present? Fails closed.
   This overrides `isRequired`, because a slot required *within a phrase* that itself dropped
   is only required relative to that phrase.
2. `excludedBySlotId` — the inverse: stand down if the named rival made it in.
3. Suppression — if a *lock* pinned this slot's rival, the rival is forced out.
4. Inclusion — locked, or forced by a lock's requires-chain, or `isRequired`, or
   `Math.random() < chanceToInclude`.
5. Literal short-circuit — a `kind: "literal"` slot carries its own text and cannot fail.
6. Morpheme selection → `findMorphemeForSlot`.

Every path returns a `ResolvedEngineSlot`; nothing is re-derived by the caller.

**Morpheme selection** (`findMorphemeForSlot`) is deliberately two steps —
`selectMorphemeForSlot`, then `findFallbackMorphemeForSlot` — so that *however* selection came
up empty (exhausted pool, or a link that found no agreeing partner), the fallback still gets
its turn. Collapsing them once left every linked slot's fallback unreachable.

Eligibility splits into two functions with different override semantics:

- `doesMorphemeMatchSlotStructure` — enabled, category match, number system, numeric range.
  **Never overridable.**
- `doesMorphemeMatchSlotTagRules` — `allowedTags` (must match *all*), `blockedTags`.

> **Core rule:** naming a morpheme — via `allowedMorphemeIds` or `fallbackMorphemeId` —
> overrides tag rules but never structure. A fallback with a blocked tag fires; a fallback of
> the wrong category does not.

Link agreement intersects the two morphemes' **full tag lists** (`getSharedTags(...) > 0`).
That is only safe because counters carry nothing but their `*_counter` tags — linking two
content words would need namespace-scoped agreement.

**`EngineAlteration.alterResolvedSlots`** runs over the resolved slots after resolution:

- Only slots with `needsAlteration && isIncluded && morpheme !== null` are touched.
- `selectAlterationDefinitions` filters the slot's listed definition ids against
  `activeVariants`: definitions claiming **no** variant group always apply (particles,
  attributives); definitions claiming groups contribute **exactly one per group**, the one
  matching the roll. Then they are sorted by `getVariantGroupOrder` so a *construction*
  (rank 10) lands before the *ending* that closes it (rank 20).
- Within a definition, rules are sorted by `priority` and **the first matching rule wins**
  (irregulars get low priority numbers, `default` gets 100).
- Each rule's operations are applied to the target's `korean` string.

Targets are `currentSlot` | `linkedSlot` | `previousSlot`. `previousSlot` is not the literal
neighbour: it walks backwards to the nearest slot that is *included and holds a morpheme*,
skipping dropped slots and literals — because reading a batchim off an empty string is wrong,
and a literal has no morpheme for a rule to inspect. Writing to a non-`currentSlot` target
requires `canChangeHostWord: true` on the definition.

**`EngineRenderer`** — regex-substitutes `{slotId}`, then `normalizeSpacing` (collapse
whitespace, pull punctuation tight, drop a leading punctuation mark, trim).

### 4.3 The data model — `src/engine/structure/`

`EngineStructure` is the root aggregate: morphemes, patterns, generation profiles,
naturalness tags, exactly one `EngineVariationControl`, and four template lists.

| Type | Purpose |
|---|---|
| `EngineMorpheme` | One lexicon entry. `korean`, `english`, `category`, `tags[]`, `formalities[]`, `numberSystem`, `numericValue`. |
| `EnginePattern` | Korean + English template, ordered `EngineSlot[]`, `constructionType`, tags, and `englishTemplatesByVariant`. |
| `EngineSlot` | The declarative constraint set for one placeholder. ~19 fields. |
| `EngineAlterationDefinition` | A named morphological transform, as *data*: `rules[] → { conditions[], operations[] }`. |
| `EngineGenerationProfile` | A context filter + the variant axes it permits. |
| `EngineVariationControl` | Practice-time only: `hideMode` + `lockedSlotIds`. |
| `ResolvedEngineSlot` / `ResolvedEnginePattern` | Intermediate results (plain types, not classes). |
| `EngineOutput` | Final: korean, english, patternId, resolvedSlotMorphemeIds, `slotDetails[]`, `activeVariants`, isComplete. |
| `EngineOutputSlotDetail` | Plain-data snapshot of what one slot did: its text after alteration, the morpheme behind it, or the reason it was left out. Every declared slot appears, included or not. |

**Open vocabularies.** `EngineMorphemeCategory`, `EngineSlotRole` and `EngineConstructionType`
are all `= string`. Their allowed values live in the `configLists` map persisted with the
config and edited in the UI's "Config Lists" tab — so adding a category is data entry, not a
code change. Only `EngineMorphemeFormality` (`casual|formal|honorific|neutral|polite|slang`),
`EngineNumberSystem` (`native|sino`) and `EngineSlotKind` (`morpheme|literal`) are closed unions.

**Field-bag construction.** `EngineSlot`, `EngineMorpheme` and `EngineGenerationProfile` are
built from an input object, not positional args:

```ts
type EngineSlotInput = Partial<EngineSlotFields> & Pick<EngineSlotFields, "id"> & { …legacy }
```

`XFields.ts` is the *single* declaration of what the thing is; the class consumes it and
`toFields()` serializes back to it, and pattern templates store the same shape. Adding a slot
field is one edit. Legacy-field migration lives in the **constructor**, beside the field it
migrates, so it is testable and so persistence doesn't need to know about it.

### 4.4 Slot vocabulary (the important half of the engine)

```ts
kind: "morpheme" | "literal"      // literal carries literalKorean/literalEnglish directly
category, role                    // structural identity
isRequired, chanceToInclude       // inclusion
allowedTags[], blockedTags[]      // tag gate: allowedTags must ALL match
allowedMorphemeIds[]              // name morphemes outright; overrides tag rules
fallbackMorphemeId                // escape hatch when the pool is empty
linkedSlotId                      // must agree (shared tag) with that slot's morpheme
requiresSlotId                    // cannot appear without that slot
excludedBySlotId                  // cannot appear WITH that slot
requiredNumberSystem, min/maxNumericValue
alterationDefinitionIds[]         // the transforms this slot can take
```

Three of these encode most of the grammar:

- **`requiresSlotId`** fixed a latent bug, not a feature: independent `chanceToInclude` rolls
  could drop an optional quantity while its counter stayed (책 권). It establishes the invariant
  **`isIncluded: true` ⟹ `morpheme !== null`** (for morpheme slots) — the included-but-empty
  phantom is gone.
- **`excludedBySlotId`** makes either/or phrasings: pair an optional slot with a required one
  excluded by it and you get exactly one of the two, every time — 물 두 잔 주세요 *or* 물 좀 주세요.
- **Literal slots** are how English glue works without polluting the lexicon.
  `Please give me {q} {counter}{pluralS} {ofWord} {noun}` renders "three cups of coffee" or
  "coffee", never "of coffee" — because `{ofWord}` is a literal that `requiresSlotId`s the
  quantity. **Boundary:** literals can conditionally *add* text; they cannot *transform* it.
  Irregular plurals, a/an, and English word order still need a real English alteration pass.

### 4.5 Variants — how one pattern becomes many exercises

```ts
type EngineVariantSelection = Record<string, string>   // rolled: { speechLevel: "polite" }
type EngineVariantOptions   = Record<string, string[]> // offered: { tense: ["past","present"] }
```

Groups are **open strings**, not fixed fields. Two hardcoded axes was exactly the shape that
made the old `EngineSemanticFrame` / `EngineRegisterProfile` split impossible to extend — a
third axis meant a third class. Here a third axis is data.

The flow: profile declares `variants` → `rollVariants` picks one value per group → the
selection drives (a) which morphemes are admitted via `doesProfileAllowMorpheme`, (b) which
alteration definition fires per group, (c) which English template is used.

Two findings baked into this design:

- **Tense does not compose with speech level.** 갔 + AEO gives 갔아요 — 았/었 is itself an AEO
  product and re-harmonises. So endings must *enumerate* tense × level (9 definitions); only
  *constructions* chain.
- **English marks tense, not politeness.** So 9 Korean forms need only 3 English templates.
  `EnginePattern.englishTemplatesByVariant` is keyed `"group:value"` (`"tense:past"`), checked
  group by group, falling back to `englishTemplate`.

A design decision worth knowing: **one construction per pattern, baked in — not a construction
pool.** It kills the English-literal combinatorics, makes invalid combinations unwritable, and
cuts verification cost. Tense and speech level roll *inside* the pattern.

### 4.6 Generation profiles

One class, `kind: "semantic" | "register" | "custom"` — the kind is only a grouping label in
the editor and carries no behaviour. A profile holds `variants` plus preferred/blocked lists
for tags, categories, naturalness tags, pattern tags and construction types.

The filtering logic lives in `EngineGenerationProfileFilter.ts` as pure functions
(`doesProfileAllowPattern`, `doesProfileAllowMorpheme`, `rollVariants`,
`getSelectedSpeechLevel`) — deliberately extracted, because it used to live *inside the test
file*, meaning the tests asserted on functions defined thirty lines above them.

Two asymmetries to remember: **an empty preference list is not a rejection** (it means "I don't
narrow this"), and blocks always win over preferences.

Speech level is a filter on vocabulary as well as a choice of ending. `EngineMorpheme` carries
`formalities: EngineMorphemeFormality[]` — 저 declares `["polite","formal"]`, 나 declares
`["casual"]`, and the vast neutral majority (커피 is 커피 however politely you ask) declares
**nothing**, which means "suits all".

### 4.7 Hangul — `src/engine/hangul/Hangul.ts`

Pure exported functions, no engine types. A Hangul syllable is one code point composed from
three indices (initial / medial / final), so everything here is arithmetic, not string matching.

`decomposeSyllable` `composeSyllable` `getLastSyllableIndex` `replaceLastSyllable`
`getFinalBatchim` `hasFinalBatchim` `getPredicateStem` `getStemBatchim`
`attachFinalConsonant` `removeFinalBatchim` `replaceFinalBatchim` `removeEnding`
`getLastVowel` `getAEOConnector` `applyAEO`

**The key domain function is `getStemBatchim`**: it strips a trailing 다 *first*, so 먹다 has
batchim ㄱ even though the word ends in a vowel. Every rule that asks about batchim means the
stem. The morpheme editor and the rule engine both read a word through this function, so they
can never reach different conclusions about the same Korean.

`applyAEO` implements the 아/어 contraction table — vowel harmony (ㅏ/ㅗ → 아, else 어), the
하 → 해 special case, the ㅡ contraction that looks at the *preceding* vowel (아프 → 아파,
쓰 → 써), and the ㅗ+아→ㅘ / ㅜ+어→ㅝ / ㅣ+어→ㅕ / ㅚ+어→ㅙ / ㅏ+아→ㅏ merges.

This module was extracted out of `EngineAlteration` (which went 778 → ~280 lines) precisely
because these are the fiddliest rules in the project and needed to be directly testable.

### 4.8 Persistence and migration — `engineService.ts`

`fetchEngineConfig(uid)` / `saveEngineConfig(uid, payload)` read and write the
`engineConfig/current` document and its `patterns` subcollection, with explicit
serialize/deserialize per type and a final `removeUndefinedValues` pass (Firestore rejects
`undefined`). Import/Export files keep patterns inline; only Firestore splits them.

- **Only what changed is written.** The service remembers the main document and each pattern
  document as of the last save or read (key-sorted JSON, `updatedAt` aside), writes the ones that
  differ and deletes removed patterns. So the Engine page's autosave after loading costs nothing,
  and `updatedAt` marks the last real change to the main document. Saves are queued, so
  overlapping autosaves each compare against what the previous one wrote.
- **A save is refused before anything is written** when two patterns share an id (they would
  collapse into one document) or when any document would exceed 1 MiB. Sizes are counted with
  Firestore's own storage rules (`firestoreDocumentSize.ts`), not JSON length; the Engine page
  shows them and warns from 80%. `npm run test:emulator`
  checks that count against the emulator's own limit.
- **A config written before the split** has its patterns in the main document's own list. It is
  read from there while the subcollection is empty, and its first save moves them out.

Slots and morphemes serialize via `toFields()` — **their stored shape is their own field bag**,
so adding a field needs no edit in the service.

Migrations are handled in three tiers, all read-only-on-load and never written back:

| Old shape | New shape | Handled in |
|---|---|---|
| `semanticFrames[]` + `registerProfiles[]` | one `generationProfiles[]` | `deserializeGenerationProfiles` |
| `variationControls[]` (a list) | one `variationControl` | `deserializeVariationControl` |
| slot `alterationDefinitionId` (singular) | `alterationDefinitionIds[]` | `EngineSlot` constructor |
| morpheme `formality` (single), `hasBatchim` | `formalities[]`, derived batchim | `EngineMorpheme` constructor |
| definition `register` | `variants: { speechLevel }` | `getDefinitionVariants` |
| profile `registers` / `preferredFormalities` | `variants` | `EngineGenerationProfile` ctor |

Once a migrated document is saved again, only the new keys are written.

### 4.9 Tests

There is no test runner. `src/engine/test-data/` holds the executable suites and their
test-only fixtures (the shipped defaults they generate from live in `src/engine/defaults/`), each bundled by Vite SSR and run by Node, throwing on failure:

- `hangulTest.ts` — ~61 table-driven checks over the 아/어 table, batchim surgery, irregulars.
- `resolvePatternTest.ts` — generates every fixture pattern, plus alteration-chaining smoke tests.
- `engineFeatureControlTest.ts` (~1400 lines) — the real regression suite. One `run*Demo()`
  per feature: generation profiles, speech level, explicit morphemes, dependent slots, literal
  slots, exclusion reasons, slot fields, fallbacks, locked dependencies, exclusive slots,
  variant axes, variation control.

Because `Math.random()` has no injection seam yet, several of these assert over 200–300
iteration loops rather than deterministically.

---

## 5. The Engine page — `src/pages/engine-page/`

A full CRUD editor for the entire engine config plus a practice drill. Laid out as:

```
EnginePage.tsx            # the page: practice + config tabs (EngineWorkspace)
useEngineConfig.ts        # config state, Firestore load, debounced autosave, persistence status
engineEditorTypes.ts      # tabs, modal state, each editor's form state
engineEditorOptions.ts    # fixed option lists and labels
engineEditorForms.ts      # pure helpers: engine object <-> form state, rule parts, pattern checks
engineTransfer.ts         # Import/Export file format
engineOutputLog.ts        # practice output log file
ui/
  pattern-editor/         # PatternEditorModal, SlotEditorCard, PatternTemplateChecks
  morpheme-editor/  alteration-editor/ (+ RuleEditorCard)  generation-profile-editor/
  config-vocabularies/    # the Config Lists tab blocks
  editor-controls/        # Field, SelectField, TagPicker, ModalFooter, DangerButton, ...
  output-details/  storage-usage/  engine-transfer-panel/
```

The components share `EnginePage.module.css`. It has two main tabs:

**Practice tab** — pick a generation profile and either a specific pattern or "random",
generate, and inspect. Backed by `EngineVariationControl`:
- `hideMode` (`off | hideKorean | hideEnglish | hideRandom`) masks one side for recall drilling;
  the side is decided once per generation and stored on the output so revealing doesn't reshuffle.
- `lockedSlotIds` pins slots to whatever they resolved to on the **previous** output
  (`buildLockedSlotMorphemeIds`), so regenerating varies only the rest. A slot not present in
  the last output can't be locked — but an *existing* lock stays clickable, or a slot that
  dropped out could never be unchecked again.
- Both only apply when a specific pattern is selected, never to a random one.

**Config tab** — four sub-tabs (Patterns / Morphemes / Alteration Rules / Config Lists) with
modal editors: `PatternEditorModal` (+ `SlotEditorCard`, `AlterationChainPicker`),
`MorphemeEditorModal`, `AlterationEditorModal` (+ `RuleEditorCard`, `ConditionEditor`,
`OperationEditor`), `GenerationProfileEditorModal`.

Notable page mechanics:

- **State is a set of `useState` lists in `useEngineConfig`**, seeded from
  `applyEngineConfigDefaults(null)`, then replaced by the Firestore config on mount, resolved by
  the same function (`services/engineConfigDefaults.ts`, shared with the flashcard runtime). An `EngineStructure` is rebuilt with `useMemo` from those
  lists on every change and handed to the generator.
- **Debounced autosave**: a 600 ms `setTimeout` on every config dependency, guarded by a
  `hasLoadedEngineConfig` ref so the initial load doesn't immediately write back. Status is
  surfaced as `loading | ready | saving | saved | error`.
- **First-run bootstrap**: if no saved config exists, the in-memory defaults are written up.
- **Template reconciliation strip** — the pattern editor diffs `{placeholders}` in both
  templates against declared slot ids in both directions: placeholders with no slot (one click
  adds them all), and slots referenced by no template. That second direction is how a mistyped
  `{countedNounn}` becomes visible instead of silently rendering empty.
- **Derived batchim display** — `describeBatchim()` reads a morpheme through the same
  `getStemBatchim` the rules use, so the editor shows the engine's conclusion rather than a
  hand-entered boolean.
- **Four template kinds** (`morpheme`, `pattern`, `alteration`, `construction`) let you save a
  configured item as a reusable starting point; `TemplateListBlock` lists and deletes them, and
  "Save Current As" warns explicitly when it would overwrite an existing id.

---

## 6. The rest of the app — page conventions

Every route follows the same folder shape:

```
pages/<name>-page/
  <Name>Page.tsx            # container: data loading, orchestration
  <Name>Page.module.css
  reducer/
    <Name>PageState.ts      # State type + Action discriminated union
    <Name>PageReducer.ts    # pure reducer + initial state
  ui/<child-component>/     # presentational children, each with its own .module.css
  data/                     # static seed/reference data
```

Pages use `useReducer` for domain state and plain `useState` for modal open/close flags. Data
flow is uniformly: `useEffect` on mount → `auth.currentUser` → `fetchX(user.uid)` →
`dispatch({ type: "SET_X" })`, and mutations write to Firestore *and* dispatch locally.

| Route | What it is |
|---|---|
| `/` | Home |
| `/vocabulary` | Configurable-column table over the notes of the built-in vocabulary notetype (§10). Review state is each word's flashcard schedule: Mark Reviewed answers Good, Forgot answers Again. Until the old `vocabularyWords` list is converted (one button, non-destructive), a banner offers the conversion. |
| `/notes` | Grammar notes. `Note` is a 7-way discriminated union on `type` (abbreviation, conjugation, hanja, idiom, particle, vernacular, syntax), each extending `BaseNote`. |
| `/dailynotes` | Freeform journal entries with a TipTap rich-text editor. |
| `/categories` | Category → Subcategory → Word tree. |
| `/characters` | Hangul reference: stroke-order and tongue-position diagrams plus audio, resolved by convention in `data/characterAssets.ts` (`/character-assets/{folder}/…`) from `public/`. |
| `/resources` | Curated link directory with sidebar + search. |
| `/engine` | §5. |

---

## 7. Code conventions

Consistent enough across the engine that they read as house style:

- **Full-word names, no abbreviations.** `alterationDefinitionIds`, not `altDefIds`.
- **Explicit getters/setters on every field.** Java-flavoured, ~289 accessors across
  `structure/`. Private fields, alphabetically ordered.
- **Guard-clause style** — early returns over nested conditionals; the engine has almost no
  `else`.
- **Comments explain *why*, in prose.** Block comments above a function state the decision and
  what went wrong without it, often with a Korean example (`먹다 -> 먹어요`). They are the design
  record; read them before changing engine behaviour.
- **Predicate naming**: `doesX`, `isX`, `shouldX`, `hasX`, `getX`, `findX` (nullable), `buildX`,
  `pickX`.
- **`null` for absent domain values, `undefined` only for optional params.**
- **Data over code**: morphology is JSON-shaped `EngineAlterationDefinition`s, not TypeScript
  branches. Adding a conjugation is authoring data in the UI.
- **All randomness funnels through one `pickRandomFrom`** per class, so seeding later is a
  single-method change.

---

## 8. Known open items

Carried forward from the architecture review; useful context when proposing changes.

- **English alteration pass is missing.** Literal slots conditionally add English text but
  cannot transform it. A real pass needs three things the Korean one lacks: `field:
  "korean" | "english"` on operations, new conditions (`numericValueAtLeast`,
  `startsWithVowel`), and **`namedSlot` targeting** — `previousSlot` is positional in *Korean*
  order and English word order differs.
- **Condition builder** is planned as a recursive tree (`{ type: "all"|"any"|"not",
  conditions }`), shipping DNF first — explicitly *not* a formula string.
- **Nesting** (clause + 는 것(은/이/을) + clause) is deliberately last: it needs a depth cap,
  cross-boundary alteration, upward `isComplete` propagation, and English *restructuring*
  (먹는 것을 좋아해요 → "like eating"). Nesting with a naive English renderer is worse than none.
- **Morpheme senses** — 쓰다 "write" vs "bitter" share only `korean` and irregular class. Cheap
  interim is an optional `lexemeId`; do the full lexeme/sense split when homographs actually hurt.
- `Math.random()` is uncontrolled in `EngineGenerator`, so tests stay probabilistic.
- Morpheme lookup is O(slots × morphemes) per generation; a `Map` built once per
  `resolvePattern` fixes it.
- `EngineAlteration` defaults to the full Korean payload, so `undefined` means "all built-in
  rules", not "none" — and the orchestrator constructs it internally while the generator uses
  injection, which blocks adding a second (English) pass cleanly.
- `normalizeSpacing` strips only one leading punctuation mark (`^[,.!?]\s*`, no `+`).
- `EnginePatternTemplate` / `EngineConstructionTemplate` still carry
  `preferredSemanticFrameIds` / `preferredRegisterProfileIds` from before the profile merge;
  they are stored but unused by the engine.

---

## 9. Korean glossary (for reading the code)

| Term | Meaning |
|---|---|
| **batchim** (받침) | The final consonant of a syllable. Drives almost every particle and ending choice. |
| **stem** | A predicate minus its dictionary-form 다. `먹다` → `먹`. |
| **AEO** (아/어) | The connective vowel attached to a stem, chosen by vowel harmony, with a table of contractions. |
| **particle** | A postposition marking grammatical role: 은/는 topic, 이/가 subject, 을/를 object, 으로/로 instrument. Form depends on the host's batchim. |
| **speech level / register** | 반말 casual, 해요 polite, 합니다 formal. Marked on the verb ending *and* on pronoun choice (나 vs 저). |
| **counter / classifier** | A measure word required with a number: 잔 for cups, 권 for books. Must agree with the counted noun — this is what `linkedSlotId` exists for. |
| **native vs sino numbers** | Two number systems; each counter demands one. `requiredNumberSystem`. |
| **irregular classes** | ㄷ (듣다 → 들어요), ㅂ (춥다 → 추워요), ㅡ (아프다 → 아파요). Tagged on morphemes (`digeut_irregular`, `bieup_irregular`) and matched by low-priority rules. |
| **attributive** | A verb/adjective form that modifies a noun: 먹는, 예쁜, 좋은. |

---

## 10. Flashcards — `src/flashcards/`

Anki's data model with FSRS-6 scheduling, built so that some cards can be sentence-engine output.
The scheduler only ever sees **cards**, so hand-written cards and engine cards share one review
system.

### 10.1 Model

```
FlashcardNotetype   fields[] (by id) + templates[] + css, kind: standard | cloze | engine
  └ FlashcardNote   field values keyed by field id, or engineInstructions (engine kind)
      └ FlashcardCard   one per template (one per cloze number); ALL scheduling lives here
          └ FlashcardReviewLogEntry   append-only, one per answer (training data for FSRS)
FlashcardDeck → FlashcardDeckConfig   (Anki "deck options" preset)
```

Firestore, under `users/{uid}/`: `flashcardNotetypes`, `flashcardNotes`, `flashcardCards`,
`flashcardReviewLog`, `flashcardDecks`, `flashcardDeckConfigs`. The prefix exists because
`users/{uid}/notes` already holds grammar notes. Everything except the review log is held whole,
client-side; the log only grows, so it is read only for exports.

**Keeping reads low** (`getFlashcardCollection` in `flashcardService.ts`):
- *Session copy* — loaded once per visit to the app and shared by the review and vocabulary pages.
  Every service write updates it after the server accepts the write, so pages cannot disagree with
  what was saved, and moving between pages costs no reads.
- *Incremental sync* — every flashcard write stamps the document with `syncStamp`
  (`serverTimestamp()`, the server's clock). The browser keeps a persistent, unlimited-size Firestore
  cache (`lib/firebase.ts`). A new visit reads the cache, then queries each collection for
  `syncStamp > lastSync − 5 min`, so it pays only for what changed. Sync state is in localStorage.
- *Full re-read* — on first use in a browser, when the last full read is over 24 hours old, or on
  a page's Refresh button. Deletions made on another device more than ~5 minutes before the last
  sync are only noticed by a full re-read (recent ones are caught by the overlap window).
- Writes still need a connection: a save waits for the server to accept it.

- **Field ids, not positions.** Notes store `fields: Record<fieldId, string>`; templates still
  address fields by display name (`{{Korean}}`), as in Anki. Renaming or reordering a field
  touches no note.
- **Deterministic ids.** Card id = `${noteId}-${templateId}`; review log id = `${ms}-${cardId}`.
  Re-running a migration or card generation overwrites rather than duplicates.
- **Dates, not day numbers.** `due` is a `Date`: an exact time for learning cards, the start of a
  study day for review cards. Study-day arithmetic (rollover hour, default 4am) lives only in
  `StudyDay.ts`.
- **Built-ins have fixed ids** (`learnkr-vocabulary`, `basic`, `basic-reversed`, `cloze`, decks
  `default`/`vocabulary`, preset `default`). `ensureFlashcardDefaults` creates missing ones and
  never overwrites existing documents, so edits to a built-in's templates survive.

### 10.2 Scheduling — `cycle/fsrs/`, `cycle/scheduling/`

FSRS only; there is no SM-2 history to stay compatible with. Ported from the Anki clone in the
reverse-engineering project, where each formula was checked against values Anki 25.09's Rust
backend wrote into a real review log. `fsrsTest.ts` asserts those same stored values (difficulty
4.832 → 2.915 → 1.265; graduation to 2 and 30 days), not values computed by this code.

- `getNextCardStates(card, context)` — what each of the four buttons would do. `answerCard` applies
  one and returns `{ card, reviewLogEntry }`; it is pure, and the service writes both in one batch.
- Learning steps follow Anki (`steps.rs`): Hard on the first step is the midpoint of the first two.
- Interval fuzz follows `fuzz.rs`. Its random factor is seeded from card id + reps, so the label on
  a button is exactly what pressing it gives. (Rust's RNG is not replicated; only the property is.)
- No load balancer yet; it needs per-day due counts and arrives with the review screen.

### 10.3 Engine cards — `cycle/engine/`, built-in **Sentence Pattern** note type

An engine note stores **instructions** (`patternId`, optional `generationProfileId`,
`pinnedVariants`), never a sentence; each template may pin further variants and becomes its own
card with its own schedule. `getEngineCardAvailability(note, template, structure)` reports
`available` or one specific reason (`engineDisabled`, `patternMissing`, `patternDisabled`,
`profileMissing`, `profileDisabled`, `variantGroupMissing`, `variantValueMissing`,
`missingInstructions`).

It is **derived every time, never stored** — the engine config changes freely and nothing could
keep a stored status honest. An unavailable card is held out of study (`getCardStudyStatus` →
`engineUnavailable`) and its schedule is left untouched; once the pattern is fixed the card is
simply overdue, which FSRS already handles through elapsed time.

Engine notetypes are excluded from Anki export (`isNotetypeExportable`): real Anki cannot run the
engine, and a frozen sentence would misrepresent the card.

- **Generation** (`EngineCardGeneration`): each showing calls `EngineGenerator.generateFromPatternId`
  with the note's pattern and profile, the note's fixed variations with the card type's on top, and a
  seeded random source (seed = card id + reps + when it was shown), so the question and answer show
  the same sentence and the next showing gets a new one. The output fills the generated fields by id
  (`korean`, `english`, `pattern`, `variants`; anything else, like Notes, is stored and typed in) and
  goes through the ordinary renderer and card frame. Nothing generated is saved.
- **Engine changes** (small): the generator and orchestrator take an injected random source
  (`EngineGenerationOptions.random`, restored after the call) and `pinnedVariants`, which replace the
  roll for their groups only. Unseeded generation on the Engine page is unchanged.
- **Which variations a pattern responds to** (`getPatternVariantGroups`) is found by asking the
  engine: the pattern is generated with each value of a group under the same seeds, and a group whose
  values ever change the sentence counts. Static analysis would miss speech level, which the shipped
  config expresses by word choice (저/나) rather than tagged endings. Only those groups are offered in
  the editor, passed to generation, or named in the Variants field, so a pattern with its tense built
  in is never labelled with a tense it did not use. Cached per pattern per loaded config.
- **Runtime** (`services/engineService.ts` `loadEngineRuntime`, `EngineRuntimeBuilder`): the saved
  Engine config with the Engine page's own fallbacks, one document read per visit, dropped whenever
  the Engine page saves. Loaded only on pages that show engine cards; until it arrives, engine cards
  are held back like unavailable ones.
- **Queue**: `buildEngineAvailabilityCheck` feeds `isCardAvailable` to the deck list and the session,
  so a card the engine cannot serve shows as "need attention" instead of a blank card.
- **Editing**: the Add window shows Pattern, Generation profile and Fixed variations (only the groups
  the chosen pattern varies) instead of the generated fields; the preview generates a real sentence
  (Another sentence re-rolls). In the note type manager each engine card type can fix variations of
  its own, and a new engine card type copies the first one's layout. The browser lists engine notes
  by pattern, and plain-text search matches the pattern id.

### 10.4 Vocabulary

The vocabulary table is the notes of the `learnkr-vocabulary` notetype (fields Korean / English /
Nuance / Extra Notes, one "Korean → English" card). The old two-month rule is gone; scheduling
columns (Needs Review, Due, Card State, Last Reviewed) are derived from the card.

`buildLegacyVocabularyMigration` converts `vocabularyWords` once, from a button on the page. Note
id = old word id. A word reviewed inside its two-month window becomes a review card due when the
stamp would have expired, with FSRS memory seeded so that interval is what the model expects (at
90% retention, stability equals the interval) and a `manual` log entry saying so. Every other word
becomes a new card. The old collection is left in place as a backup.

### 10.5 Review screen — `/review`, `/review/:deckId`

- **Rendering** (`cycle/template/TemplateRenderer.ts`) implements Anki's template language on the
  same parse tree card generation uses: fields, conditionals, `FrontSide`/`Tags`/`Deck`/`Card`,
  filters (`text`, `cloze`, `cloze-only`, `type`, `hint`, `furigana`, `kana`, `kanji`, `tts`), nested
  cloze, and Anki's character diff for type-in answers. LearnKR's quiz filters are in §10.8. Engine cards will pass generated fields in
  through `renderCard({ fieldsByName })`.
- **Card frame** (`components/card-frame/`): every card runs in a sandboxed iframe (`allow-scripts`,
  opaque origin), because templates can carry their own JavaScript and must not reach the Firebase
  session. A bridge inside the frame plays audio/TTS, reads the type-in box, forwards keys, and
  shims `sessionStorage`/`localStorage` (the real APIs throw in an opaque origin; custom templates
  use them to carry front-side state to the back). Messages are accepted only from the frame's own
  window.
- **Queue** (`cycle/queue/`): learning cards first when due and never limited; reviews (most overdue
  first, per-day stable tie-break) and new cards (deck order, then position) capped by daily limits;
  new cards interspersed evenly. A parent deck's limit caps its subdecks combined, from the studied
  deck down. Rebuilt after every answer.
- **Daily limits** are counters on each deck (`dailyCounts`, stamped with the study day so stale
  counts read as zero). An answer writes card + review log + affected decks in one batch
  (`saveReviewAnswer`); undo is the exact inverse (`undoReviewAnswer`) and deletes the log entry.
- Shortcuts: Space/Enter show answer or the suggested rating (Good, or Again after a wrong quiz
  answer), 1–4 rate (1–9 pick a choice on a quiz question), R replay, E edit the note, Z or Ctrl+Z
  undo, Esc back to decks.
- Not yet: burying siblings.
- Deliberately out of scope: math rendering. Anki's MathJax/LaTeX markup is shown as plain text.

### 10.6 Anki import / export and media — `src/flashcards/anki/`, `services/ankiPackageService.ts`

Review page → **Import Anki File** (.apkg or .colpkg from desktop Anki) and **Export to Anki** (.apkg).

- **Format** (`flashcards/anki/`, no Firebase): `AnkiZip` (zip via the platform's
  CompressionStream), `AnkiZstd` (fzstd to decode; export writes valid zstd frames of raw blocks, so
  no encoder ships), `AnkiProtobuf` (protobufjs over `anki-protos.json`, the schema REA extracted
  from the installed Anki 25.09.4), `AnkiSqlite` (SQLite WASM with Anki's `unicase` collation,
  loaded on demand). `AnkiCollectionReader` reads schema 18 and legacy schema 11 into one shape.
- **Import mapping** (`AnkiImportMapping`, pure): ids `anki-<id>` (Anki's Default deck → LearnKR
  `default`); notes matched by Anki guid, so re-import updates fields when the Anki copy is newer and
  never duplicates; existing notetypes, decks and presets are never overwritten; day-number due
  dates become dates; SM-2 cards with no FSRS memory are seeded from their interval; every regular
  deck comes over, filtered decks do not (their cards go home).
- **Export mapping** (`AnkiExportMapping`, pure): Anki-origin ids and guids come back; LearnKR ids
  hash to stable ids; presets never take Anki's id 1 (Anki keeps its own Default on import, which
  would silently drop the exported one); names made unique; engine notetypes excluded.
- **Media** lives in Cloud Storage at `users/{uid}/media/{filename}` (`services/mediaService.ts`,
  `storage.rules`). Fields keep bare filenames, the Anki form; the review screen swaps them for
  download URLs (which carry their own token) just before rendering, because the sandboxed card
  frame cannot sign in. Same name + same bytes = no-op; same name + different bytes = stored as
  `name-<sha1 prefix>.ext` and references rewritten. A failed media upload never fails an import.
- **Verified against real Anki**: a .colpkg of a real collection (1,786 notes, 11,098 revlog, 266
  media) imported by LearnKR, then exported and imported by Anki's own backend, gives identical
  notes/cards/fields, FSRS memory, today's due counts in every deck, all referenced media, and a clean
  integrity and media check. (Review entries for cards deleted long ago are not imported; Anki's
  .apkg importer itself creates only decks that hold cards.) `scripts/ankiRoundTripCheck.ts`
  reproduces the LearnKR half without Firebase.
- Cloud Storage requires the Blaze plan; the bucket should be in us-central1, us-east1 or
  us-west1 for the no-cost tier. `firebase deploy` now also deploys `storage.rules`, so the bucket
  must exist before deploying.

### 10.7 Editing — `/browse`, `/notetypes`, `cycle/editing/`, `components/flashcard-editing/`

Review page → **Add**, **Browse**, **Note Types**, **Create Deck**, ⚙ on a deck; Browse → **Check Media**,
**Change Note Type…**; review screen → **Edit** (E).

- **Pure logic** (`flashcards/cycle/editing/`): `NotetypeEditing` (field/template operations on a
  draft; a field rename rewrites `{{Old}}` in every form — sections, filters — inside templates;
  `planNotetypeSave` turns before + draft into documents: a removed card type deletes its cards, a
  new or changed one gives existing notes the cards they now qualify for, in the note's deck and
  position; existing cards are never reset), `NoteEditing` (the note the editor saves, its new cards,
  duplicate check on the first field, next cloze number), `NoteSearch` (a subset of Anki's search
  syntax, documented at the top of the file, plus `media:` for Check Media), `MediaCheck` (missing
  and unused files; `_`-prefixed files are never unused, as in Anki).
- **Built-in notetypes** can be edited but not deleted, and the fields and card types they ship with
  cannot be removed (the vocabulary table reads its notetype by field and template id). Additions
  to them can be removed again.
- **Removed fields**: template references stay (flagged in the template editor), and a note's value
  for the field is dropped the next time that note is saved — not by rewriting every note at once.
- **Field editor** (`FieldEditor`): contenteditable with bold/italic/underline/sub/superscript,
  attach, paste and drag-and-drop of files, microphone recording (WebM/Ogg/MP4 by browser), cloze
  (Ctrl+Shift+C, Alt for the same number), and an HTML view. Fields are stored with bare media
  filenames; the editor shows Storage URLs and maps them back on every edit (`fieldMedia.ts`), and
  the note editor maps once more on save as a safety net.
- **Safety**: the editor is not sandboxed like the card frame, so field HTML is sanitized with
  DOMPurify before display. A field that sanitizing would change (script, event handlers) opens as
  HTML source only, so editing can never silently strip what a card relies on; untouched fields are
  saved back byte-for-byte.
- **Saving**: `saveFlashcardChanges` writes notetypes, decks, notes and cards, then deletions, and
  updates the session copy. Pages re-read the session copy afterwards (no Firestore reads).
- **Preview**: `CardPreview` renders through the review screen's own renderer and sandboxed frame.
- **Decks** (`DeckEditing`, review page ⚙ → Deck Settings): create (missing parents are created, as
  in Anki; a subdeck inherits its parent's preset), rename — which is also how a deck moves, since
  the hierarchy is the `::` name — with its subdecks following, delete (subdecks and their cards go
  too; notes left with no cards are deleted; review history is kept), description, and the options
  preset: pick, clone, edit (daily limits, learning/relearning steps in Anki's `1m 10m` notation,
  desired retention, maximum interval) or delete (its decks fall back to Default). Default and
  Vocabulary, and their presets, cannot be deleted; a protected subdeck of a deleted deck moves to
  the top level.
- **Change Note Type** (`ChangeNotetype`, Browse with notes of one type selected): fields map by
  name then position, cards by position, both adjustable. A continued card keeps its schedule and
  is re-keyed to `noteId-templateId` for its new card type (import and the vocabulary page rely on
  that form), and `moveReviewLogEntries` points its review history at the new id. Unmapped old cards
  are deleted after a confirmation; a note that would be left with no cards blocks the change; notes
  whose new fields fail the target's checks (a quiz list, a cloze without deletions) are reported.
- Not yet: Empty Cards, find and replace, tag management beyond typing tags.

### 10.8 Quiz cards — `cycle/quiz/`

Built-in note types **Multiple Choice**, **Select All That Apply**, **Select All That Don't Apply**,
**Fill in the Blanks** and **Type in the Answer**. Every choice, statement and blank has its own
optional explanation, and every type has an optional card-wide **Explanation** field.

- **Template filters** (`QuizRendering`), in the spirit of `{{type:Field}}`: `{{choice:F}}` (one
  correct answer), `{{select:F}}` / `{{select-not:F}}` (tick what applies / does not apply),
  `{{blanks:F}}` (a box for every `{{cN::answer::hint}}` on one card) and `{{blank-notes:F}}` (the
  per-blank explanations, paired with the card's blanks by cloze number). Choices are shuffled per
  showing; `choice fixed` / `select fixed` keep the written order. The renderer leaves `[[quiz:N]]`
  plus a `QuizSpec`; `prepareCardSides` draws controls on the question and the marked result, with
  explanations, on the answer.
- **Field formats** (`QuizFormat`): fields stay HTML strings. A choice list is one item per line,
  `[x] text || explanation` (`[ ]` for wrong / does not apply); lines are split on real newlines,
  which rich-text HTML never needs, so cells can hold any inline HTML and media. Blank explanations
  are `cN || explanation` lines.
- **Grading** happens in the app, not the card: the frame bridge reports what was ticked or typed
  with the type-in text (`cardFrame:typed`), the app checks it field by field
  (`parseFrameResponses`), and `gradeCard` decides the suggested rating. Blanks compare ignoring
  case, spacing and Hangul composition; type-in answers must match exactly, as in Anki.
- **Editor** (`QuizFields`): which fields are choice lists, blanks or blank notes is read from the
  templates, as Anki reads cloze fields, so renamed fields and custom notetypes keep working. The note
  editor shows `ChoiceListEditor` (rows with a correct/applies tick and two compact rich-text cells)
  and `BlankNotesEditor` (one explanation per blank in the text); the Blank button is the cloze
  button. Saving refuses a list with fewer than two items, multiple choice without exactly one
  tick, and blanks text without blanks.
- **Anki export** leaves quiz cards out (Anki has no such filters and would show the marked list on
  the front); Type in the Answer is plain Anki and exports.

### 10.9 Tests

```bash
npm run flashcards:test:all        # the flashcards group (see scripts/runSuites.mjs)
npm run test:emulator              # service layer + security rules vs LOCAL emulators
```

The emulator suites need the Firestore and Auth emulators; `npm run test:emulator` starts them,
runs the `emulator` group, and stops them. The emulator
enforces `firestore.rules`, so the suite signs in as the owner and also checks that other users'
data and anything outside `users/` are refused.
`src/lib/firebase.ts` connects to emulators whenever it is not on the production hostname, and
under Node there is no hostname, so it cannot reach production.
