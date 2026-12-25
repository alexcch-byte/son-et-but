# Son et but !

A French learning app for early readers in French immersion. It is laid out like a set of lessons, with French throughout and English one tap away.

- **14 lessons,** from farm animals to numbers up to 20. Each has words, sentences, a dialogue, actions to act out, words to trace, and practice.
- **12 grammar lessons:** le/la, un/une, plurals, il/elle, mon/ma/mes, where things are, être, avoir, ne…pas, yesterday/tomorrow, adjectives that match, and -er verbs. Each has a spoken rule, examples to tap, then eight sentences to finish.
- **7 games:** sound nets, easy pick, memory, balloons, a maze, word builder and sentence builder.
- **A daily mission** of about five minutes: words to review, pictures, sounds, then speaking.
- **Mon équipe:** stars earn a team of animal hockey players. Nothing earned can be lost.
- **🐢 Slow** plays the French more slowly. **English** shows and says the translation.
- **🎤 Record** to compare your voice with the model. Recordings are deleted when you close the box.

It is a web app that installs to the home screen and works offline. There are no accounts, ads or tracking, and progress stays on the device.

## Run it

Needs Node 20.19 or newer.

```sh
npm install
npm run dev      # on this computer; the address for other devices is printed too
npm run build    # type check, tests, then dist/
npm run preview  # serve the build, with offline support
```

The microphone, offline mode and installing need HTTPS (or `localhost`). Every push to `main` is tested and deployed to GitHub Pages: https://alexcch-byte.github.io/son-et-but/ (needs **Settings → Pages → Source** set to **GitHub Actions** once).

## Parent screen

Hold **Parents: hold** at the bottom of a lesson for 1.5 seconds. It has results, a reward goal, a device check, voice recording and backup.

## Credits

- Placeholder voice: Piper `fr_FR-siwis-medium`, trained on the [SIWIS French corpus](https://datashare.is.ed.ac.uk/handle/10283/2353), University of Edinburgh, CC BY 4.0
- English voice: Piper `en_US-ljspeech-medium`, public domain
- Fonts: Andika (SIL) and Baloo 2, Open Font License
