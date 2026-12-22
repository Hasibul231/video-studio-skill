# Sound design: less, and on the right frame

## Plan before the picture is final
List each sound with its time, the visible cause and why it is there. A sound with no visible cause is cut.

## Restraint
- Most cuts need no sound. Keep the strongest accents for two or three moments in the whole video.
- One "whoosh" style move is enough; repeating it on every transition reads as template.
- Silence is a tool: use it once, fade into it, never by accident.

## Checks
- Music sits at least 10 dB under the voice while someone speaks (`add-music.sh` ducks it; confirm by listening).
- Measure every downloaded or generated effect before using it; some come back silent: `ffmpeg -i fx.wav -af volumedetect -f null -` and look at `max_volume`.
- An effect's peak is often not at the start of its file. Place the file so the peak lands on the visual event.
- AAC encoding can shift the whole audio track by a few tens of milliseconds. If hits look late in the export, compare a sharp sound's position in the export with the design time, and correct with one constant, not by editing each cue.
- Ask a person to listen on headphones and on a phone speaker. Never say you heard it.

## Licences
Music and effects need a licence that covers where the video will be published. Keep a list of file, source, licence and required credit beside the project.
