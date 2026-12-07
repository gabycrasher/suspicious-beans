# 🫘 Suspicious Beans

A goofy party game for phones. Everyone gets the same secret question, except the imposter(s), who get a different one. Answer, defend your answer, vote, then watch the fuse lineup reveal who the imposter was.

**Play:** https://gabycrasher.github.io/suspicious-beans/

## How it works
- The host taps **Host** and enters the admin password. The game makes a 5-letter room password and a QR code.
- Everyone else opens the site on their own phone and types the room password. A laptop or TV can join as a watch-only big screen.
- The host's device runs the game. Players connect to it directly over WebRTC with [PeerJS](https://peerjs.com), so there is no game server or database.
- If two phones can't connect directly (mobile data, different networks, strict Wi-Fi), the game switches to a backup route after about 7 seconds. It relays messages through public MQTT brokers (EMQX, HiveMQ and Mosquitto) over secure WebSockets. Relayed messages are encrypted with a key made from the room password.
- There are two modes, picked by which admin password is used: **Family** and **After Dark (18+)**. Each has its own question bank in `questions.js`.
- Everyone types their own answer; there are no multiple-choice options.
- In the debate, every player takes a turn explaining why they put their answer, crew and imposters alike. In Online mode the screen shows the turn order, then the floor opens for arguing.
- The host picks where you're playing:
  - **Same room** (default): answers stay on each phone. After everyone locks in, each player privately sees the real question for a few seconds (the imposter sees both questions), then it hides. Then each phone shows nothing but the timer and that player's answer, full screen. Everyone turns their phone around and takes a turn explaining why they put their answer. When the timer runs out, voting starts.
  - **Online**: the question and everyone's answers show on every screen. This works best on a video call.
- The difficulty goes up every couple of rounds. The two questions get closer together, timers get shorter, and twist rounds appear.
- The host can kick players, skip phases, cancel a round, or end the lobby (which signs everyone out). If the host also plays, they see exactly what every other player sees.
- Perks are earned with a loot meter: +1 ⭐ for voting for an imposter, +2 ⭐ for escaping as the imposter. 3 ⭐ gives a guaranteed loot box, and any star-earning round has a small chance of a bonus drop. Perks are saved on each device for future games. Common ones are small; legendary ones are rare.

## Files
- `index.html`: layout and styles
- `game.js`: game logic, networking, original bean art and sounds
- `questions.js`: question pairs and dares

All art, sounds and questions are original.
