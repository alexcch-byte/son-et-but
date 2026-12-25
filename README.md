# Son et but !

A French sound game for early readers in French immersion. It has two games:

- **Les sons:** hear a word and shoot the puck into the net with the sound you hear. Five pairs: ou/u, oi/ou, on/an, in/an, ch/j.
- **Les mots:** meet up to four new words, then hear a word and find its picture. 225 words in 14 themes, from farm animals to numbers up to 20.

Each session is eight or ten questions and two words said aloud, then it stops. Missed words come back sooner.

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

Hold **Parents: hold** on the first screen for 1.5 seconds. It has results, a device check, voice recording, and backup.

## Credits

- Placeholder voice: Piper `fr_FR-siwis-medium`, trained on the [SIWIS French corpus](https://datashare.is.ed.ac.uk/handle/10283/2353), University of Edinburgh, CC BY 4.0
- Font: Andika, SIL, Open Font License
