// Seasonal and festival looks (11 Dec 2026).
// 1. The landing page picks one by itself for each visitor: a festival when one is near, otherwise the season where
//    they are (northern or southern half of the world, from their time zone). Christmas uses the original look.
//    The super organizer can fix one look for the landing page instead (Organizer panel → Looks).
//    Only the landing page changes: the rest of the site keeps each person's own look.
// 2. Everyone can also pick any of these as their own look for the whole app (Profile → Look), or "Automatic",
//    which follows these same rules for them on every page (lib/skins.js AUTO).
// Styles are built by lib/seasonart.js (served at /looks/seasons.css). Original designs, no brands or characters.

export const SEASON_SKINS = [
  { id: "winter", name: "Winter", blurb: "Snowy hills, frosted pines and a pale moon. Calm and cold.", theme: "#16324F", font: "Nunito:wght@600;800",
    swatch: ["#16324F", "#3E7CB1", "#CFE3F3", "#FFFFFF"] },
  { id: "spring", name: "Spring", blurb: "Blossom branches, green hills and a soft blue sky.", theme: "#EAF7FF", font: "Baloo+2:wght@500;700",
    swatch: ["#EAF7FF", "#E0568F", "#5FAE5B", "#FFFFFF"] },
  { id: "summer", name: "Summer", blurb: "Big sun, turquoise sea and warm sand.", theme: "#FFF4D6", font: "Lilita+One",
    swatch: ["#FFF4D6", "#0FA3B1", "#FF7A1A", "#FFFFFF"] },
  { id: "autumn", name: "Autumn", blurb: "Copper trees, falling leaves and a golden evening.", theme: "#2B1A14", font: "Fraunces:wght@600;800",
    swatch: ["#2B1A14", "#C2571A", "#E9A93B", "#FFF8EE"] },
  { id: "newyear", name: "New Year", blurb: "Midnight blue, gold and fireworks over the city.", theme: "#0B1033", font: "Playfair+Display:wght@700;800",
    swatch: ["#0B1033", "#E7C15A", "#FF5C8A", "#FFFFFF"] },
  { id: "lunar", name: "Lunar New Year", blurb: "Red and gold, glowing lanterns and plum blossom.", theme: "#7A0A16", font: "Yeseva+One",
    swatch: ["#7A0A16", "#D4141F", "#F5C542", "#FFF6E6"] },
  { id: "eid", name: "Eid", blurb: "A golden crescent, stars and lanterns over deep green.", theme: "#0B3B38", font: "Amiri:wght@400;700",
    swatch: ["#0B3B38", "#127A6E", "#E2B654", "#FFFBF0"] },
  { id: "easter", name: "Easter", blurb: "Pastel eggs, tulips and a spring meadow.", theme: "#F4EEFF", font: "Baloo+2:wght@500;700",
    swatch: ["#F4EEFF", "#8C6BD6", "#F7C948", "#FFFFFF"] },
  { id: "halloween", name: "Halloween", blurb: "A huge moon, bats and grinning pumpkins. Spooky, not scary.", theme: "#150A24", font: "Creepster",
    swatch: ["#150A24", "#FF7A1A", "#8A4FD8", "#FFF3E6"] },
  { id: "diwali", name: "Diwali", blurb: "Rows of glowing diyas, marigolds and sparkles.", theme: "#2A0B45", font: "Yatra+One",
    swatch: ["#2A0B45", "#E0218A", "#FFB02E", "#FFF7EC"] }
];

// Festival dates that move each year (dates used where the festival is widely marked; some places differ by a day).
const LUNAR = ["2027-02-06", "2028-01-26", "2029-02-13", "2030-02-03", "2031-01-23", "2032-02-11"];
const EID = ["2027-03-10", "2027-05-17", "2028-02-27", "2028-05-05", "2029-02-15", "2029-04-24", "2030-02-05", "2030-04-13", "2031-01-25", "2031-04-02", "2032-01-14", "2032-03-22"];
const DIWALI = ["2026-11-08", "2027-10-29", "2028-10-17", "2029-11-05", "2030-10-26", "2031-11-14", "2032-11-02"];

// Picks the look for a date and time zone. Kept as plain text because it runs in the visitor's browser on the
// landing page (served from the cache, the same for everyone); pickSeason() below runs the same text on the server.
const SOUTH = "^(Australia|Antarctica)/|^Pacific/(Auckland|Chatham|Fiji|Tongatapu|Apia|Noumea|Efate)|^America/(Argentina|Sao_Paulo|Santiago|Montevideo|Asuncion|La_Paz|Lima|Punta_Arenas|Bahia|Recife|Fortaleza|Belem|Cuiaba|Campo_Grande|Porto_Velho|Rio_Branco|Maceio|Araguaina)|^Africa/(Johannesburg|Maputo|Harare|Lusaka|Windhoek|Gaborone|Maseru|Mbabane|Blantyre|Lubumbashi|Luanda|Dar_es_Salaam|Nairobi|Kigali|Bujumbura)|^Indian/(Mauritius|Reunion|Antananarivo)";
const INDIAN = "^Asia/(Kolkata|Calcutta|Colombo|Kathmandu|Singapore|Kuala_Lumpur)|^Indian/Mauritius|^America/(Port_of_Spain|Guyana|Paramaribo)|^Pacific/Fiji";
export const PICK_SRC = `function(now,tz,fixed){
if(fixed)return fixed;var L=${JSON.stringify(LUNAR)},E=${JSON.stringify(EID)},D=${JSON.stringify(DIWALI)};
var y=now.getFullYear(),m=now.getMonth()+1,dd=now.getDate();
var day=function(s){var p=s.split('-');return Math.round((new Date(y,m-1,dd)-new Date(+p[0],p[1]-1,+p[2]))/864e5)};
var near=function(list,b,a){for(var i=0;i<list.length;i++){var n=day(list[i]);if(n>=-b&&n<=a)return true}return false};
var A=y%19,B=Math.floor(y/100),C=y%100,Dd=Math.floor(B/4),Ee=B%4,Ff=Math.floor((B+8)/25),G=Math.floor((B-Ff+1)/3),H=(19*A+B-Dd-G+15)%30,I=Math.floor(C/4),K=C%4,Ll=(32+2*Ee+2*I-H-K)%7,M=Math.floor((A+11*H+22*Ll)/451),em=Math.floor((H+Ll-7*M+114)/31),ed=((H+Ll-7*M+114)%31)+1;
var easter=y+'-'+em+'-'+ed;
var south=new RegExp(${JSON.stringify(SOUTH)}).test(tz||''),indian=new RegExp(${JSON.stringify(INDIAN)}).test(tz||'');
if(m===12&&dd<=26)return 'classic';
if((m===12&&dd>=27)||(m===1&&dd<=5))return 'newyear';
if(near(L,7,7))return 'lunar';
if(near(E,3,3))return 'eid';
if(near([easter],7,1))return 'easter';
var dw=near(D,5,2),hw=m===10&&dd>=17;
if(dw&&(indian||!hw))return 'diwali';
if(hw)return 'halloween';
var q=south?((m+5)%12)+1:m;
return (q<=2||q===12)?'winter':q<=5?'spring':q<=8?'summer':'autumn';
}`;
// eslint-disable-next-line no-new-func
export const pickSeason = (now = new Date(), tz = "", fixed = "") => new Function("return " + PICK_SRC)()(now, tz, fixed);

// The inline script for the landing page. ?look=<id> shows any look (for checking). It only touches this page,
// and only for visitors who haven't picked a look of their own; the app puts their own look back as they leave.
export function landingScript(fonts, fixed = "") {
  return `(function(){try{
var F=${JSON.stringify(fonts)};var q=new URLSearchParams(location.search).get('look');var own=null;try{own=localStorage.getItem('ss-skin')}catch(e){}
var tz='';try{tz=Intl.DateTimeFormat().resolvedOptions().timeZone||''}catch(e){}
var s=(q&&F[q]!==undefined)?q:(own&&own!=='classic'&&own!=='auto'?null:(${PICK_SRC})(new Date(),tz,${JSON.stringify(fixed)}));
if(!s||F[s]===undefined)return;var d=document.documentElement;
if(s==='classic')d.removeAttribute('data-skin');else d.setAttribute('data-skin',s);d.setAttribute('data-landing-look',s);
if(F[s][0]&&!document.getElementById('ss-skin-font')){var l=document.createElement('link');l.rel='stylesheet';l.id='ss-skin-font';l.href='https://fonts.googleapis.com/css2?family='+F[s][0]+'&display=swap';document.head.appendChild(l)}
var m=document.querySelector('meta[name=theme-color]');if(m)m.content=F[s][1];
}catch(e){}})();`;
}
