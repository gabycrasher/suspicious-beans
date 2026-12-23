# 🫘 Suspicious Beans

A goofy party game for phones. Everyone gets the same secret question, except the imposter(s), who get a different one. Answer, defend your answer, vote, then watch the fuse lineup reveal who the imposter was.

**Play:** https://gabycrasher.github.io/suspicious-beans/

## How it works
- The host taps **Host** and enters the admin password. The game makes a 5-letter room password and a QR code.
- Everyone else opens the site on their own phone and types the room password. A laptop or TV can join as a watch-only big screen.
- The host's device runs the game. Players connect to it directly over WebRTC with [PeerJS](https://peerjs.com), so there is no game server or database.
- If two phones can't connect directly (mobile data, different networks, strict Wi-Fi), the game switches to a backup route after about 7 seconds. It relays messages through public MQTT brokers (EMQX, HiveMQ and Mosquitto) over secure WebSockets. Relayed messages are encrypted with a key made from the room password.
- One site, seventeen games. The admin password the host types picks which lobby runs: **Suspicious Beans (Family)**, **Suspicious Beans: After Dark (18+)**, **Bean Heads**, **Word Sandwich** (whose lobby also plays **Word Chain**), **Charades**, **Bean Cards** (**Cutter** and **Color Beans**), **Hungry Beans**, or **Bean Party** (eight party games, see below). Players just type the room password and land in whichever game the host picked. The two Suspicious Beans modes each have their own question bank in `questions.js`.
- In Suspicious Beans everyone types their own answer; there are no multiple-choice options. (Bean Party questions are tap to answer.)
- In the debate, every player takes a turn explaining why they put their answer, crew and imposters alike. In Online mode the screen shows the turn order, then the floor opens for arguing.
- The host picks where you're playing:
  - **Same room** (default): answers stay on each phone. After everyone locks in, each player privately sees the real question for a few seconds (the imposter sees both questions), then it hides. Then each phone shows nothing but the timer and that player's answer, full screen. Everyone turns their phone around and takes a turn explaining why they put their answer. When the timer runs out, voting starts.
  - **Online**: the question and everyone's answers show on every screen. This works best on a video call.
- The difficulty goes up every couple of rounds. The two questions get closer together, timers get shorter, and twist rounds appear.
- The host can kick players, skip phases, cancel a round, or end the lobby (which signs everyone out). If the host also plays, they see exactly what every other player sees.
- Perks are earned with a loot meter: +1 ⭐ for voting for an imposter, +2 ⭐ for escaping as the imposter. 3 ⭐ gives a guaranteed loot box, and any star-earning round has a small chance of a bonus drop. Common ones are small; legendary ones are rare.
- Perks only last for one lobby. The host's device keeps every player's bag; everyone starts a lobby with 1 free common perk, and when the lobby ends the perks are gone.

## 🧠 Bean Heads
A "who am I?" game with its own TV game-show look, unlocked by its own admin password.
- Everyone gets a pictured identity from games, movies, cartoons, books, comics, anime, or famous real people. All the identities in a round share one true fact, which is everyone's clue: "Both your characters have fur" with 2 players, "All 4 of your characters have a tail" with 4. So every character you see in a round fits your clue. The game tries not to repeat the last few rounds' clues. Only if no fact fits everyone (not the case with the current pictures, even for 16 players) are players split into as few groups as possible, each with its own clue.
- Players take turns, any number of players from 2 up, in a random order. Your stopwatch only runs on your turn, up to a limit the host sets (1–5 minutes). The fastest correct guess wins the round.
- If the guessing player's phone drops offline, their turn is only skipped after 15 seconds offline in a row, so a reload or a quick switch to the call app is fine.
- **Same room:** everyone reads the clue and presses Start. Then every phone counts down 3-2-1 while it goes on your forehead (screen facing out), shows who goes first, and the pictures and the first timer appear together. On your turn, ask questions out loud. When you know who you are, take your phone down and tap "I got it": your time is recorded and the next player's timer starts straight away (their phone buzzes).
- **Online:** everyone reads the clue (and can already see everyone else's character, never their own) and presses Start. Each turn starts with a 3-2-1 "your turn" countdown, then your timer runs in the corner of the screen. Ask your questions on the call and type who you think you are. Small typos are accepted, but typing a different character's exact name (Mario when you're Wario) never counts. A right answer stops your timer; a wrong one just lets it keep running.
- **Last 10 seconds** of any turn: the timer turns into a red countdown and the guessing player's phone vibrates every second (Android; iPhones don't allow websites to vibrate).
- Loot stays rare: Bean Heads players start without a perk. Only the round winner earns a ⭐ (3 ⭐ = a loot box), plus a 10% surprise drop. Bean Heads perks include First Letter, Name Counter, Where From?, Head Start, Big Rewind, Bonus Clue and Time Warp.
- Every dealt identity has a real picture. The site includes 243 local pictures, with their Pinterest image sources listed in `pics/sources.json`. Pictures can also come from two places:
  - **🖼️ Picture pack** (button in a Bean Heads lobby): the host picks pictures on their own phone, one at a time or lots at once (files named after the character are matched automatically). They're shrunk, saved only in that phone's browser, and sent over the game link only to players in the lobby, and only to those allowed to see that character (never your own character in Online mode). Nothing is uploaded to the site.
  - **`pics/` folder** in this repo: image files named after a character are picked up automatically. Anything here is public; see `pics/README.md`.
  - Bean Heads always deals identities with pictures. If there are too few pictured identities that share a clue, the host sees a clear message instead of a name-only card.

## 🥪 Word Sandwich
A letters race for 2 or more players, unlocked by its own admin password. The two letters are the bread; your word is the filling.
- Each round, two players pick the letters: one picks the **first** letter and the other the **last**, at the same time, so neither knows the other's letter. The pickers take turns down the player list, so everyone gets to pick. Pickers say the letter into their phone ("B", "bee", "B for ball" and NATO words like "tango" all work) or tap it on an A–Z grid, then lock it in.
- A letter pair needs at least 5 words in the word list, so impossible pairs can't happen. Once one picker locks in, letters that don't work with it are greyed out on the other picker's grid (J, Q and V can never be last). If a picker runs out of time (20 s) or leaves, the game picks for them.
- After a 3-2-1, the letters appear on every screen at once. Everyone races to say (or type) a real word that starts with the first letter and ends with the last. The first real word wins the round. Wrong words show everyone why they didn't count ("doesn't end with T", "isn't in the dictionary"), and each player can try once a second.
- Points: 100 for the win, plus 20 for every letter past the level's shortest length, times the level bonus. So a long word is worth more than a quick short one.
- Levels need longer words: Level 1 = 3+ letters, 2 = 4+, 3 = 5+, 4 = 6+, 5 = 7+. The host sets the time to find a word (20–90 s) and whether someone who didn't win gets a dare.
- The results show the winning word in tiles, some other words that would have worked, the longest possible word, and how many words fit.
- **Voice** uses the browser's own speech recognition (Chrome, Edge and Safari; Firefox doesn't have it). It's tap-to-talk: it only listens after you tap the mic, for one word, so people talking in the same room don't get picked up by mistake. In Chrome the audio goes to Google's speech service; in Safari, to Apple's. Tapping and typing always work too.
- Words are checked on the host's phone against `words/enable1.txt`, the public-domain ENABLE list (172,823 words; about 450 KB to download). Only the host downloads it. It has plurals and verb forms but no names. It also has some unusual words, which still count.

## 🔗 Word Chain
Uses the same admin password as Word Sandwich: in that lobby the host switches **Which game?** to Word Chain.
- Players take turns in a random order. Each word must start with the last letter of the word before (apple → egg → giraffe); the first player can say any word. Words have to be in the word list, long enough for the level (same lengths as Word Sandwich), and not already said this round.
- Each turn has a clock the host sets (8–30 s, 15 s by default). It gets 1 s shorter for every 8 words in the chain, but never under 5 s, so rounds always end. Run out of time or tap **Give up** and you're out; the last bean standing wins.
- Wrong words show everyone why they didn't count ("doesn't start with E", "was already said", "is too short", "isn't in the dictionary"). You can keep trying until your clock runs out, once every 0.7 s.
- Points: 10 for each word plus 5 for every letter past the level's shortest length, and 150 for the last bean standing, all times the level bonus. The first player out gets the dare, if dares are on.
- Voice and typing work the same as Word Sandwich (only the player whose turn it is sees the mic). The results show the whole chain and its longest word.

## 🎭 Charades
For 2 or more players, unlocked by its own admin password. One player acts, everyone else guesses.
- Players act in lobby order. The actor presses **I'm ready** (or passes), then after a 3-2-1 gets a set time on stage (45–120 s, 60 by default) to get through as many words as they can. Only the actor's phone is ever sent the word; everyone else sees its category and how many words it has. An actor who isn't ready within 45 seconds is skipped.
- **Same room:** people shout their guesses and the actor taps whoever got it first.
- **Online** (video call): players type or say their guess and the host's device checks it. Little words, word endings and small typos don't matter ("brush teeth" counts for "Brushing your teeth"). Wrong guesses show on everyone's screen. The actor can still tap a name if someone said it out loud.
- The actor has 3 skips per turn and can undo the last point.
- Points: 100 for each word you guess, and 50 to the actor for each word guessed, times the level bonus.
- Five levels: easy actions and animals, then trickier ones, scenes and characters, movies, and finally sayings. The level goes up after everyone has acted once, twice or three times (the host picks), so everyone gets the same difficulty.
- With dares on, a guesser who got nothing gets a dare; if nobody guessed anything, the actor does.

## 🃏 Bean Cards
For 2 to 16 players, unlocked by its own admin password. The lobby has two card games; the host switches **Which game?**. The host's device deals and checks every move, and each phone is only ever sent its own cards.

**✂️ Cutter** (normal playing cards, 54 with the two jokers): get rid of all your cards first.
- Two players get 9 cards each. With "Auto", up to 4 players use 1 deck, 5 to 9 use 2, and bigger tables use 3. The first player can start with any card.
- Play a card with the same suit or the same number or letter as the card on top. If you can't or don't want to, pick one card; you can play that card right away or keep it. If a 2, 3 or Joker made you pick, your turn ends. Clubs are called Flowers.
- **No hints, in both games:** phones never show which cards fit (they aren't even told). Play a wrong card and you take it back, pick one more and lose your turn. If cards were aimed at you, you pick those too.
- **8** skips the next player. **J** turns the game around. With two players, both mean you go again.
- **A** goes on anything and asks for a suit. The next player can change it with their own A.
- **2** makes the next player pick 2 and lose their turn. They can pass it on with any 2, the 3 of the same suit, or the Joker of the same color.
- **3** makes them pick 3. They can pass it on with any 3 or the Joker of the same color, or play the 2 of the same suit and pick only 1 (their turn still ends).
- **Jokers** make the next player pick 5. The black one goes on spades and flowers, the red one on hearts and diamonds. Only another Joker or the A Master stops it.
- **The A Master (ace of spades)** blocks any 2, 3 or Joker aimed at you, and then the next player can play anything. With nothing to block, it works like any other A.
- **The cutter card** lies face up under the deck. The 7 of its suit cuts the game: everyone's cards are counted and the fewest cards wins (a tie goes to the lower points). Nobody can cut until everyone has had two turns; before that it's a normal 7. The cutter card is never a Joker. The game never points out which 7 cuts.
- **If the cutter card is a 7 itself,** nobody plays: the cards are dealt, counted right away, and the lowest points win 100.
- **Points when counting:** 4 to 10 as they are, J 11, Q 12, K 13, A 15, 2 is 20, 3 is 30, Joker 50, A Master 60.
- Every deal starts with the deck being shuffled on screen, and then the cutter card turns up.
- The last card goes down face down. After about 5 seconds of drum roll it turns over, and that player wins.
- Score: 100 for the winner, plus 5 for every card the others are left with (250 at most).

**🌈 Color Beans** (Uno-style, 108 cards, original art and names): match the color, number or symbol. Skip, Reverse, +2, Wild and Wild +4. A picked card can be played right away or kept. A Wild +4 can be doubted: whoever is wrong picks (4 for a bluff, 6 for a wrong doubt). Say **Last bean!** when you're down to one card, or someone can catch you before the next player moves and you pick 2. The winner scores what everyone else is left with. If the last card is a +2 or a Wild +4, the next player still picks those cards first and they count, as in Uno's own rules.

**Host settings:** which game, online (default) or same room, time per turn (15 to 60 s), cards each, decks, dares, who wins a cut (fewest cards or lowest points), and two versions of the rules that work in both games:
- **They add up:** when cards to pick are passed on, the numbers add (a 2 on a 2 is 4 cards). A 2 on a pile of 3s takes 2 off.
- **Play matching cards together:** Q + Q, or all four 4s, in one turn. One of them has to fit; the last one you tap ends up on top. Two 2s give 4 cards, two 8s skip two players.

In the same room, cards turn face down whenever it isn't your turn. If you run out of time, a card is picked for you. If you leave, your cards go back under the deck.

## 🍽️ Hungry Beans
Tic-tac-toe where bigger beans swallow smaller ones, for 2 to 16 players, unlocked by its own admin password. It plays the same online or in the same room.
- Two sides, Red and Blue, with nine beans each: three small, three medium and three big. Three of your color in a row wins. Red starts.
- On your turn, put one of your beans on the board, in any size you like, or move one that's already there.
- A bean can go on an empty square or on top of any smaller bean, theirs or your own. Same size doesn't work.
- Moving a bean frees whatever it had swallowed. If that gives the other side three in a row, they win, even if the same move made a line for you.
- Swallowed beans are never sent to the players' phones, so you have to remember them. The host can switch on small dots that show how many are under there and which color.
- **2 players:** one against one. They take turns being Red.
- **3 or more:** the host picks **Teams** (shuffled every game, teammates take turns) or **Winner stays** (two play, the rest watch, and the loser goes to the back of the line). After a tie, both go to the back.
- Out of time means you lose that turn. Three in a row loses the game. If the same position comes up three times, or after 90 moves, it's a tie.
- Score: 100 for a win (everyone on the team gets it), 30 each for a tie. The loser gets a dare.
- Host settings: time per turn (15 to 90 s), beans per side (9 or 6), dots, dares.

## 🎄 Bean Party
Eight quick party games in one lobby, made for 13 or more people in the same room (up to 24). The host picks a game, or **Surprise mix** for a different one every round. Scores carry on from game to game.

| Game | In one line |
|---|---|
| Who Got It Wrong? | Answer in secret, then act like you got it right. If most of the room got it wrong, you hunt the few who knew. |
| Bean Poker | Guess a number, then bet, raise or fold as hints appear. The closest guess still in takes the pot. |
| Two Liars, One Genius | Three people explain an answer. Only one of them can see it. |
| Secret Twins | Find the other half of your pair without saying your word. Some people have no twin. |
| Hot Bean | Answer to throw. Only one throw is the real bomb. |
| Dodgy Dealer | Sell the room a fact that may be a lie. |
| Customs Check | Say where you come from. The officer searches you or lets you through. |
| Poisoned Tea | Right answers let you peek into a cup or swap two. Then drink or refuse. |

- Host settings: speed (quick, normal, relaxed), dares on or off, and whether the host plays.
- **Dares** go to the loser or a caught bluffer. The host or the person who got it can ask for a different one.
- All the questions, claims, pairs, countries and dares are in `facts.js`. Lines marked with `*` can go out of date (who is president, records, champions). They were last checked on 23 December 2026.
- `tests/check-facts.mjs` compares the facts with saved source pages.

## Character categories
The Bean Heads host can uncheck Anime, Video games, Books, or Cartoons & animated movies in the lobby. Categories overlap: turning off either matching category removes the identity. The selection is saved with the lobby and applies to the next deal. Most famous people and live-action characters remain available; crossover cards explicitly tagged as games, such as MrBeast's Fortnite appearance and Peter Parker, follow the Video games checkbox too.

All assignments are validated against their clue before a round starts. If a small custom picture pack needs multiple clue groups, each card identifies its group and the clue names the linked players.

## Files
- `index.html`: layout and styles
- `game.js`: game logic, networking, original bean art and sounds
- `questions.js`: question pairs and dares (one dare list per game)
- `characters.js`: the Bean Heads character list (names, aliases, emoji, true traits)
- `heads.js`: the Bean Heads game (host logic, screens, picture pack)
- `words.js`: Word Sandwich and Word Chain (letter picking, turns, voice input, word checking, screens)
- `charades.js`: Charades (the words, guess checking, turns, screens)
- `cards.js`: Bean Cards (both games: rules, dealing, card art, screens)
- `hungry.js`: Hungry Beans (rules, teams, the beans, screens)
- `facts.js`: Bean Party questions, claims, pairs, countries and dares
- `party.js`: Bean Party rules, run by the host
- `partyui.js`: Bean Party screens
- `words/enable1.txt`: the word list both word games check against (public domain, see `words/README.md`)
- `tests/`: run `node --test tests/heads.test.mjs tests/words.test.mjs tests/charades.test.mjs tests/cards.test.mjs tests/hungry.test.mjs tests/party.test.mjs`
- `pics/`: optional public character pictures for Bean Heads (see `pics/README.md`)

All bean art, sounds and questions are original. Character art and photographs in `pics/` came from Pinterest and belong to their respective owners; their source image links are recorded in `pics/sources.json`.
