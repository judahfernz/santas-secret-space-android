// Watching a live game (13 Dec 2026). A group member can open any live game with ?watch=1 to watch it,
// e.g. on a laptop or a TV: the server then builds the view for an onlooker who isn't playing, so it never shows
// that person's own cards, tickets, secret word or votes, even if they're also playing on their phone.
// Watching never changes anything: the page sends no moves (see app/components/WatchMode.js).
export const WATCHER = Object.freeze({ id: "00000000-0000-0000-0000-000000000000", name: "", email: "watcher@watch.invalid" });
export const watching = request => { try { return new URL(request.url).searchParams.get("watch") === "1"; } catch { return false; } };
export const viewerOf = (request, me) => (watching(request) ? WATCHER : me);
