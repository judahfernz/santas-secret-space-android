// Real product photos for the gift lists (11 Dec 2026, Judah asked for the actual product pictures).
// Keyed by Flipkart product id (the pid in each "See it on Flipkart" link). Taken from each product page's own
// og:image on 11 Dec 2026. Add a line here when a new list goes up; a gift without one keeps its illustration.
const IMG = (path) => `https://rukminim2.flixcart.com/image/416/416/${path}`;
export const PHOTOS = {
  // 5 Secret Santa gifts nobody's heard of
  MUGH4U2DHEWWRHZG: IMG("xif0q/mug/o/u/b/self-stirring-electric-automatic-mixing-coffee-cup-with-lid-for-original-imahjn9wwgh8yb3g.jpeg"),
  PNCGCYJGHCAZCCFC: IMG("xif0q/pencil/i/l/x/plantable-newspaper-pencils-treewise-original-imahd3kmdedhcyzq.jpeg"),
  TLPHRHNHF7ZJQHSZ: IMG("xif0q/table-lamp/x/e/m/sunset-lamp-imn-sun-01-k2c-26-original-imahrhncxagwqrqp.jpeg"),
  TDPH6RY4NNKZEM5U: IMG("xif0q/three-d-printer-pen/g/f/m/22-3d-pen-with-usb-cable-with-3-1-75mm-pla-filaments-original-imah974an4hbzyze.jpeg"),
  SDKGFD6ZKHJZXFNV: IMG("xif0q/sand-clock/k/y/s/nautical-handmade-brass-5-minute-sand-timer-inside-blue-water-a-original-imahayffh7v62uhy.jpeg"),
  // Desk gifts for a colleague you barely know
  LASGYGY2JVXPRHRG: IMG("xif0q/laptop-stand/s/j/i/490-laptop-stand-adjustable-laptop-computer-stand-multi-angle-enriched-transparent-original-imah9fv7b46y32cx.png"),
  PCSHFVAKN7AZMVPV: IMG("xif0q/plant-container-set/y/q/6/5-pista5-mithark-original-imahff4wgavh8jp6.jpeg"),
  CLDH5VSUNZXUPBZQ: IMG("xif0q/calendar/r/n/k/flip-desk-calendar-aesthetic-office-and-home-1-2026-table-original-imahsah2cpsffhfc.jpeg"),
  TLPHHNMKTPJCFG7Z: IMG("xif0q/shopsy-table-lamp/a/s/k/touch-control-3-color-modes-led-adjustable-eye-protection-with-enriched-0-original-imahhnjsgam42g4g.jpeg"),
  ACCF2GF2UK8JHTNF: IMG("ki3gknk0/mousepad/t/m/j/foam-3d-ergonomically-designed-non-slip-mouse-pad-with-gel-wrist-original-imafxyzttkbhgghc.jpeg")
};
