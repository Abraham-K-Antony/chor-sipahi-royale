# Chor Sipahi Royale (राजा मंत्री चोर सिपाही)

A custom **4–10 player** Raja Mantri Chor Sipahi web game inspired by [chorsipahi.com](https://chorsipahi.com/), built with React, TypeScript, Tailwind CSS, and PeerJS (WebRTC multiplayer with zero database setup needed — ready for Vercel!).

## Custom House Rules Included

| Role | Hindi | Points | Default Inclusion |
|---|---|---|---|
| **Raja** (King) | राजा | `1,000` | Always included; starts the round |
| **Rani** (Queen) | रानी | `900` | 1st extra role added (5+ players) |
| **Mantri** (Minister) | मंत्री | `800` | Always included (optional guesser) |
| **Sipahi** (Police) | सिपाही | `500` | Always included (default guesser) |
| **Doctor / Master** | डॉक्टर / मास्टर | `400` | 6+ players (Master available as swap / 10p) |
| **Postman** | डाकिया | `300` | 7+ players |
| **Milkman** (Doodhwala) | दूधवाला | `200` | Classic low-point civilian (8+ players) |
| **Chor** (Thief) | चोर | `0` | Always included |
| **Daku** (2nd Thief) | डाकू | `0` | Toggleable for 8+ players |

- **Only Leaders Reveal:** Raja calls the Sipahi (or Mantri); all townspeople and thieves stay hidden!
- **Exact Scoring:**
  - *Correct Guess:* Everyone keeps their own printed chit points (thief gets `0`).
  - *Wrong Guess:* Guesser gets `0`, Chor steals the guesser's points, and all innocent townspeople keep their own points!
- **Fun Optional House Rules (Lobby Toggles):**
  - **Chor Escape Rule:** Caught Chor gets 1 guess to spot the Milkman/Rani and steal 50% or 100% of the guesser's points.
  - **Special Role Powers:** Doctor shields 1 hidden player from a wrong accusation, Postman peeks Innocent vs. Thief, Daku gets `+200` bandit loot if missed.
- **Play Modes:**
  - **Create New Room / Join with Code:** Peer-to-peer online multiplayer across phones/browsers using a 4-letter code or `?room=XXXX` share link (zero backend/DB required on Vercel!).
  - **Pass & Play:** Single-device mode with privacy handoff curtains for 4–10 friends in the same room.
  - **AI Bots:** Fill any empty seat with smart bots that bluff in chat!

## Local Development

```bash
npm install
npm run dev
```

## Deploy to Vercel

1. Push this folder to GitHub, GitLab, or Bitbucket and import it in [Vercel](https://vercel.com/new) — `vercel.json` is pre-configured (`framework: vite`, `outputDirectory: dist`).
2. Or deploy directly via the Vercel CLI:

```bash
npx vercel
npx vercel --prod
```
