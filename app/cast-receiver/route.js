// The Chromecast side of casting (20 Dec 2026). Google Cast loads this page on the TV when someone casts from the
// watch screen (its URL is registered as the receiver of the app CAST_APP_ID in the Google Cast console). The phone
// sends it the watch screen's TV link (a cast pass, lib/watchpass.js) and the page shows it full screen.
// Plain HTML: the receiver runs in the Chromecast's own browser, which doesn't need the app's code.
export const dynamic = "force-static";
const NS = "urn:x-cast:space.santassecret.watch";
const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Santa’s Secret Space</title>
<meta name="robots" content="noindex">
<script src="https://www.gstatic.com/cast/sdk/libs/caf_receiver/v3/cast_receiver_framework.js"></script>
<style>html,body{margin:0;height:100%;background:#0E2A22;color:#FFFBF3;font-family:system-ui,sans-serif;overflow:hidden}
#wait{position:absolute;inset:0;display:grid;place-items:center;text-align:center;font-size:2.4vw}
#wait b{display:block;font-size:4vw;margin-bottom:1vw}
iframe{position:absolute;inset:0;width:100%;height:100%;border:0;display:none;background:#0E2A22}</style></head>
<body><div id="wait"><div><b>Santa’s Secret Space</b>Getting the game ready…</div></div><iframe id="f" allow="autoplay"></iframe>
<script>
(function(){
  var f = document.getElementById("f"), wait = document.getElementById("wait");
  function show(url){
    try { var u = new URL(url, location.origin); if (u.origin !== location.origin || u.pathname.indexOf("/w/") !== 0) return; f.src = u.href; } catch (e) { return; }
    f.style.display = "block"; wait.style.display = "none";
  }
  var ctx = cast.framework.CastReceiverContext.getInstance();
  ctx.addCustomMessageListener("${NS}", function(e){ var d = e.data || {}; if (typeof d === "string") { try { d = JSON.parse(d); } catch (x) {} } if (d && d.url) show(d.url); });
  var o = new cast.framework.CastReceiverOptions(); o.disableIdleTimeout = true; o.skipPlayersLoad = true;
  ctx.start(o);
})();
</script></body></html>`;
export function GET() {
  return new Response(html, { headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "public, max-age=300" } });
}
