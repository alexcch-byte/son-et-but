# Son et but !

A French sound game for early readers in French immersion. The player hears a word and shoots the puck into the net with the sound they hear, *ou* or *u*, then says two words aloud. One session is ten pucks, then it stops.

It is a web app that installs to the home screen and works offline. There are no accounts, ads or tracking, and progress stays on the device.

## Run it

Needs Node 20.19 or newer.

```sh
npm install
npm run dev      # on this computer; the address for other devices is printed too
npm run build    # type check, tests, then dist/
npm run preview  # serve the build, with offline support
```

The microphone, offline mode and installing need HTTPS (or `localhost`). To try those on a tablet, put `dist/` on any static HTTPS host.

## Parent screen

Hold **Parents: hold** on the first screen for 1.5 seconds. It has results, a device check, voice recording, and backup.

## Credits

- Placeholder voice: Piper `fr_FR-siwis-medium`, trained on the [SIWIS French corpus](https://datashare.is.ed.ac.uk/handle/10283/2353), University of Edinburgh, CC BY 4.0
- Font: Andika, SIL, Open Font License
