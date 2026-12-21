# How to use the video-studio skill

A plain guide for the person making the video. You do not need to know how the tools work. You answer questions, make decisions and review what the agent shows you. The agent does the building.

## What you get

A finished video (or one per language) made by an AI coding agent: a script, a voice, animated or recorded scenes, sound effects, captions and a checked final file, sized for the platform you chose. Along the way the agent keeps a small set of files that record what you decided, so a long job does not wander.

## Three ways to make the picture (tracks)

The agent asks which look you want and saves the answer. **Track 1** (default) is motion graphics and recordings of the real product. **Track 2** is a long cartoon-style explainer with a recurring cast, built in Remotion. **Track 3** is realistic or cinematic footage generated in Google AI Studio and Flow, which you operate with your own sign-in. If you already have a voiceover, say so: the picture is then cut to your recording and no paid voice is generated. Details for the agent are in `video-studio/references/tracks.md` and `voice-first.md`.

## Before you start

You need:
- A coding agent that can use skills (for example Claude Code) with this skill installed.
- A computer with Node.js, ffmpeg and Google Chrome. The skill checks this for you (`preflight.sh`) and says what is missing.
- Optional: an ElevenLabs account for a human-sounding voice. You can use the ElevenLabs plugin (sign in once) or an API key kept in a `.env` file. Never paste a key or a password into the chat.
- Optional: a music track you have the right to use.

## Start

Open a new, empty folder for the video and ask the agent for what you want, for example: "Make a 40-second TikTok promo for our parcel lockers." The skill starts by asking you questions. It will not start work until you answer.

## The questions it asks, and why

| Question | Your answer decides |
|---|---|
| What is the video about? | Everything that is written and shown |
| Which platform? (YouTube, Shorts, Reels, TikTok, Facebook, LinkedIn, X, a website, or a meeting) | Picture shape, length, safe areas, caption style |
| Mobile view or desktop view? | Vertical for phones, or landscape for screens |
| Which type? (promo, story, explainer, pitch, walkthrough) | Pace, energy, how fast the first beat lands |
| Who watches, and what should they do afterwards? | Words, depth, what to leave out |
| Length and languages | Number of words and separate versions |
| Voice or silent? One voice or two? How is the paid voice reached? | The voice plan |
| Fonts: the suggested pairing, or your brand font? | Looks professional and stays readable on a phone. Free open-source fonts (Google Fonts) are the default; a paid brand font needs your licence |
| Music: none, or your licensed track? | Sound |
| What must never appear? What is real and what is illustrated? Which claims can you prove? | Safety and honesty rules |

If you are unsure, say so. The agent suggests a default for your platform and you correct it.

## The files the agent keeps (your project's memory)

They live in the video's folder. You can open any of them. The agent reads them at the start of every session, so it does not forget or contradict you.

| File | What it is | Who writes it |
|---|---|---|
| `BRIEF.md` | The video in one page: topic, audience, platform, view, size, length, rules | Created from your answers |
| `DECISIONS.md` | Every decision you made, dated, with the reason. Never edited, only added to | The agent, when you decide something |
| `TODO.md` | The task list by phase. One task in progress at a time | The agent, as it works |
| `STORY.md` | The story: hook, stakes, turn, proof, close, and each beat | The agent, agreed with you |
| `FACTS.md` | Every claim, number and name in the video, with its source and whether you confirmed it | The agent, from the product and from you |
| `RESUME.md` | Where things stand and what to do next after a break | The agent |
| `script.md` | The scene-by-scene script | The agent, after you approve the story |

Why this matters: AI agents lose details in long sessions and sometimes invent facts. The video may only state what is in `FACTS.md`, and the agent must check `DECISIONS.md` before suggesting anything. You can read these files yourself at any time to see what it believes.

To see a one-screen summary, ask the agent to run `track.js status`.

## The steps, and where you say yes

1. **Context.** You answer the questions. The agent saves them.
2. **Research.** The agent reads your product or topic and lists each claim in `FACTS.md`. Check it. Anything wrong or unconfirmed gets fixed or cut.
3. **Story.** The agent proposes the hook and the beats. **You approve** (or change) the story.
4. **Script.** The agent writes the words. **You confirm the script is final.** This matters: a paid voice is charged per request, so changing a word after the voice is made costs again.
5. **Picture.** The agent first proposes fonts for your type of video and language and installs them as local files. It then builds every scene and checks it with sound off, so each idea reads without audio. It shows you stills. **You confirm the picture is ready.**
6. **Voice.** The agent suggests voices (two by default, one confident male-leaning and one female-leaning, switched only at story beats). You pick by listening to free previews. It then generates one scene at a time, checks the pace and pauses, and stops if credits run low.
7. **Final.** The agent renders to the real timing, adds sound effects (and your music if you supplied it), mixes to a standard loudness and runs the checks. You get the video, a caption file and a thumbnail, and an honest list of what nobody has watched or listened to.

Nothing is published, posted or uploaded unless you say yes to that exact item.

## If you stop and come back

Start the agent in the same folder and say "continue". It reads the files above and carries on from the first open task. If you change your mind about something, tell the agent: it records the change as a new line in `DECISIONS.md` rather than rewriting history.

## What the agent will not do

- Type or repeat your passwords and keys.
- Change, delete or reply to anything in a live product it records (recordings are read-only).
- Spend credits on a voice before you approved the script and the picture.
- Publish, post, push or upload your video without a yes.
- State a fact or number that is not in `FACTS.md`.

## Honest limits

- A check can measure pace, loudness and overlaps, but it cannot hear. You listen to the voice and watch the video once before sharing.
- Platform sizes and lengths are good starting points, not guarantees. Check the platform's current guidance before uploading.
- Some parts have not been tested on every machine or language. The skill's "Verified vs untested" section lists them.

## If something goes wrong

- The agent says it is "not ready": it is missing an answer. Give it, and it continues.
- A scene looks wrong: ask for that scene to be fixed and re-rendered alone. Scenes are independent.
- The voice sounds off: say what is wrong (too fast, too flat). The agent changes the voice or direction for that scene only, and records the decision.
- You lost the thread: ask for `track.js status` and read `DECISIONS.md`.
