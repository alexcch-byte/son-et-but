# Son et but ! — notes for Claude Code

French phonics web app for a Grade 1 French immersion student (Alberta), to grow from K to Grade 3. A tablet in landscape is the main target; it must still work on a phone. React, TypeScript, Vite, PWA.

## Commands

- `npm run dev` · `npm test` · `npm run typecheck`
- `npm run build` runs the type check and tests first. Run it before calling work done.
- `npm run build:single` makes one self-contained HTML file in `dist-single/` (no service worker)

## Rules decided with the owner

- **Web app only.** Not Android.
- **Never auto-grade pronunciation.** Speech recognition on children this young is too unreliable. Record, play back, decide together.
- **Child recordings are never saved or sent.** They live in memory and are dropped on the next word. Only parent-recorded model clips are stored, on the device.
- Child-facing text and speech are in French, with picture cues. English help is one tap away.
- Nouns always come with their article.
- Sessions end by themselves after ten pucks and two spoken words. No streaks, timers, ads or losing. Rewards build something (the team).
- Mistakes get contrast (hear the sound you picked, then the word), not a buzzer.
- Stories, when added, may use only graphemes and sight words already taught, enforced at build time. A fluent speaker approves each one.
- This repo is public: no names, ages, schools or photos of children in it.

## Map

- `src/content/sounds-ou-u.json` word list. Words are split into graphemes; `contentErrors` in `src/lib/content.ts` checks it in the tests.
- `src/lib/audio.ts` clip playback, one shared audio element. Parent recordings override built-in clips.
- `src/lib/scheduler.ts` FSRS review and session picking · `src/lib/db.ts` Dexie storage, backup, restore
- `src/components/` `Game`, `Speak`, `Parent` · `scripts/make_audio.py` regenerates the voice clips

## Things that will bite

- **Never use `un`/`une` in this unit.** *Une* contains the *u* sound, so it spoils the answer. A test enforces le/la/l'.
- Clips are fetched whole and played from blob URLs, because Safari's range requests fail against a precaching service worker. Don't switch to plain `src`.
- iOS only allows sound after a tap. `say('allons-y')` in the start handler must stay inside the tap.
- Changing the Dexie schema needs a new `version()`; keep existing word ids or progress is lost.
- The built-in voice is synthetic and France-accented. Its *ou*/*u* vowels were checked by formant measurement (F2 about 700–1050 vs 2150–2500 Hz), not by a fluent listener.

## Status and next steps

Step 1 (technical test) is built and tested in desktop Chromium only.

1. **Check on the real tablet:** sound, microphone, offline, progress after a restart. Safari/iPadOS is untested.
2. **Voices:** have a fluent Canadian French speaker record the clips.
3. **MVP:** 12 graphemes, 40 words, 3 games (sound sort, word building, tracing), 4 stories. Generalize `Game` beyond two sounds, and move from one content file to units.
4. Two-week trial. Question to answer: can he read *new* words that use the taught graphemes?
5. Then the rest of Grade 1, sync and a parent dashboard, then Grades 2–3.

Curriculum targets by grade, from an English translation of Alberta's 2023 K–6 curriculum (*Français immersion et littérature*). The source's columns were scrambled, so check the official French version before building Grade 3.

| Grade | Graphemes | Sight words | Language |
|---|---|---|---|
| K | single letters, first digraphs; rhymes, first/last sounds | 5–10 | classroom words |
| 1 | ai, au/eau, on/om, in/im/ain/ein, er, ch, qu; accents; silent finals | 80–100 | simple sentences, gender, number |
| 2 | ou, oi/oin, an/am, en/em, eu, gn, ph, ill, ail, euil, ouille | 200–250 | être/avoir; present, past, future |
| 3 | ien, ieu, ion, ueil, œu; multisyllabic words | 300 | -er verbs, common irregulars, agreement |

The curriculum text lists *ou* under Grade 2, while many classrooms teach it in Grade 1. Confirm the order with his teacher.
