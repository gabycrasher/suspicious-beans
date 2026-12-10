# Bean Heads pictures folder

Bean Heads ships with 232 character and famous-person pictures in this folder, and it only deals characters that have a picture.

**How to add them**
- On GitHub: open this `pics` folder, click **Add file → Upload files**, drop the pictures in, and click **Commit changes**. They show up in the game about a minute later.
- Name each file after the character: `Sonic.jpg`, `judy-hopps.png`, `SpongeBob SquarePants.webp`. Small typos and extra bits like `(1)` are fine. Files the game can't match to a character are ignored.
- JPG, PNG, WebP, GIF and SVG all work. Small files (under ~300 KB) load fastest on phones.

**Good to know**
- Everything in this folder is public: anyone can open these pictures. The Pinterest image links for the included pictures are recorded in `sources.json`. Pinterest availability does not by itself grant reuse rights; the art and photographs belong to their respective owners.
- For pictures that stay private, use **🖼️ Picture pack** in a Bean Heads lobby instead. Those stay on the host's phone and only go to the players in that lobby.
- If a character has a picture in both places, the host's picture pack wins.
- The game reads the file names in `list.json`, and on GitHub Pages it also asks GitHub which files are here, so pictures uploaded on github.com show up without editing `list.json`. If the site is ever hosted somewhere else, add new file names to `list.json`, e.g. `["Sonic.jpg", "Mario.png"]`.
