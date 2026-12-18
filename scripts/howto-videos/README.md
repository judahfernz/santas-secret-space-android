# How-to-play videos (9 Dec 2026)

One narrated video per game (22: 10 party games, 6 live games, 6 daily puzzles), 1080x1920, 30 fps.

- Scripts and scenes: games.js (rules follow docs/organizer-rule-book.md). Stage: index.html, stage.css, stage.js.
- Voice: Kokoro (free, Apache 2.0), voice "af_heart", made on the build machine. Model files from
  github.com/thewh1teagle/kokoro-onnx releases (model-files-v1.0: kokoro-v1.0.onnx, voices-v1.0.bin). `pip install kokoro-onnx soundfile`.
- Build: `node build.mjs <id...>` renders out/<id>.mp4. `--check` saves one still per line as a contact sheet.
  VOICE=bf_emma (or am_michael, bm_george, af_bella) picks another voice.
- Paths at the top of build.mjs point at the original workspace; change ROOT/OUT/VO and the playwright path when building elsewhere.
- Ids: mostlikely never hotseat fib elf twotruths charades dares cards higherlower tombola sketch poker blackjack spin santa trivia word anagram sudoku number odd
