# 🫘 Suspicious Beans

A goofy party game for phones. Everyone gets the same secret question, except the imposter(s), who get a different one. Answer, defend your answer, vote, then watch the fuse lineup reveal who the imposter was.

**Play:** https://gabycrasher.github.io/suspicious-beans/

## How it works
- The host taps **Host** and enters the admin password. The game makes a 5-letter room password and a QR code.
- Everyone else opens the site on their own phone and types the room password. A laptop or TV can join as a watch-only big screen.
- The host's device runs the game. Players connect to it directly over WebRTC with [PeerJS](https://peerjs.com), so there is no server or database.
- There are two modes, picked by which admin password is used: **Family** and **After Dark (18+)**. Each has its own question bank in `questions.js`.
- The difficulty goes up every couple of rounds. The two questions get closer together, timers get shorter, and twist rounds appear.
- The host can kick players, skip phases, cancel a round, or end the lobby (which signs everyone out). If the host also plays, they see exactly what every other player sees.
- Perks are won after rounds and saved on each device for future games. Common ones are small; legendary ones are rare.

## Files
- `index.html`: layout and styles
- `game.js`: game logic, networking, original bean art and sounds
- `questions.js`: question pairs and dares

All art, sounds and questions are original.
