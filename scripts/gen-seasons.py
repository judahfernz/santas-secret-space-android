#!/usr/bin/env python3
# Superseded on 11 Dec 2026 by lib/seasonart.js (the site builds the stylesheet itself at /looks/seasons.css). Kept for reference.
"""Makes app/skins-seasons.css: the seasonal and festival looks (11 Dec 2026).
Each look: a palette (CSS variables, same names as the other looks), its display font, the header scenery as one SVG
drawn as the header's background, and a small animated preview for the Look picker. Original artwork, no brands or
characters. Run: python3 scripts/gen-seasons.py"""
import math, random, urllib.parse, pathlib

W, H = 1440, 620

def svg(body, defs=""):
    # The sky is drawn by the header's own gradient (so it runs the full height of a tall header); keep the art clear.
    body = body.replace("<rect width='1440' height='620' fill='url(#s)'/>", "")
    s = f"<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 {W} {H}' preserveAspectRatio='xMidYMax slice'><defs>{defs}</defs>{body}</svg>"
    return "url(\"data:image/svg+xml," + urllib.parse.quote(s, safe=" =:/'(),;.-") + "\")"

def hills(y, amp, color, seed, n=7, op=1):
    r = random.Random(seed); pts = []
    for i in range(n + 1):
        x = i * W / n; pts.append((x, y - r.uniform(0, amp)))
    d = f"M0 {H} L0 {pts[0][1]:.0f} "
    for i in range(1, len(pts)):
        x0, y0 = pts[i - 1]; x1, y1 = pts[i]; cx = (x0 + x1) / 2
        d += f"C{cx:.0f} {y0:.0f} {cx:.0f} {y1:.0f} {x1:.0f} {y1:.0f} "
    d += f"L{W} {H}Z"
    return f"<path d='{d}' fill='{color}' opacity='{op}'/>"

def pine(x, base, h, color):
    w = h * .42
    return (f"<path d='M{x} {base-h} L{x-w*.55} {base-h*.45} L{x-w*.3} {base-h*.45} L{x-w*.75} {base-h*.1} L{x-w*.35} {base-h*.1} "
            f"L{x-w} {base} L{x+w} {base} L{x+w*.35} {base-h*.1} L{x+w*.75} {base-h*.1} L{x+w*.3} {base-h*.45} L{x+w*.55} {base-h*.45}Z' fill='{color}'/>")

def stars(n, seed, color, ymax=320, rmax=1.8):
    r = random.Random(seed)
    return "".join(f"<circle cx='{r.uniform(0,W):.0f}' cy='{r.uniform(10,ymax):.0f}' r='{r.uniform(.6,rmax):.1f}' fill='{color}' opacity='{r.uniform(.4,1):.2f}'/>" for _ in range(n))

def sky(id_, stops):
    st = "".join(f"<stop offset='{o}' stop-color='{c}'/>" for o, c in stops)
    return f"<linearGradient id='{id_}' x1='0' y1='0' x2='0' y2='1'>{st}</linearGradient>"

LOOKS = {}

# ---------- Winter: twilight blue, snowy hills, frosted pines, pale moon (snowflakes stay on)
b = "<rect width='1440' height='620' fill='url(#s)'/>" + stars(60, 1, "#fff", 260) + "<circle cx='1130' cy='130' r='48' fill='#F4F8FF' opacity='.9'/><circle cx='1130' cy='130' r='80' fill='#F4F8FF' opacity='.12'/>"
b += hills(470, 70, "#B9D3EA", 2) + "".join(pine(x, 470 + (x % 3) * 6, 70 + (x * 7) % 50, "#2B577F") for x in range(60, 1440, 115))
b += hills(530, 50, "#DCEAF6", 3) + "".join(pine(x, 540, 90 + (x * 3) % 60, "#1D4466") for x in range(130, 1440, 260)) + hills(585, 30, "#FFFFFF", 4)
LOOKS["winter"] = dict(art=svg(b, sky("s", [(0, "#0F2742"), (.55, "#2E5E8C"), (1, "#8DB8DD")])), page="#0F2742", night="#0F2742", night2="#1B3A5C",
    holly="#3E7CB1", hollydk="#2C5F8C", gold="#CFE3F3", golddk="#9FC2E0", pine="#2B577F", frost="#CFE3F3", font='"Nunito"',
    h1="color:#FFFFFF;text-shadow:0 2px 0 #1B3A5C,0 0 24px rgba(207,227,243,.6);font-weight:800;letter-spacing:-.01em", lede="#E6F1FA", flakes=True,
    prev="linear-gradient(180deg,#0F2742,#2E5E8C 60%,#DCEAF6 60%)", motif="❄  ❅  ❄", mcolor="#FFFFFF")

# ---------- Spring: soft sky, green hills, blossom branches and drifting petals
r = random.Random(5)
def blossom(x, y, s, c):
    return "".join(f"<circle cx='{x+math.cos(a)*s*.55:.0f}' cy='{y+math.sin(a)*s*.55:.0f}' r='{s*.45:.0f}' fill='{c}'/>" for a in [i*2*math.pi/5 for i in range(5)]) + f"<circle cx='{x}' cy='{y}' r='{s*.25:.0f}' fill='#FFE38A'/>"
b = "<rect width='1440' height='620' fill='url(#s)'/><circle cx='260' cy='120' r='60' fill='#FFF6C9' opacity='.9'/>"
b += "".join(f"<ellipse cx='{x}' cy='{y}' rx='{rx}' ry='{rx*.35:.0f}' fill='#fff' opacity='.8'/>" for x, y, rx in [(520, 110, 70), (580, 95, 50), (980, 150, 85), (1060, 135, 55)])
b += hills(470, 60, "#A6DB8F", 6) + hills(530, 50, "#77C26E", 7) + hills(585, 35, "#4FA55A", 8)
b += "<path d='M1440 40 C1300 60 1200 120 1080 150 M1250 92 C1230 130 1240 170 1200 200 M1360 55 C1340 90 1350 120 1320 150' stroke='#6B4A3A' stroke-width='9' fill='none' stroke-linecap='round'/>"
b += "<path d='M0 70 C120 90 210 140 330 170 M140 98 C170 130 160 160 200 190' stroke='#6B4A3A' stroke-width='9' fill='none' stroke-linecap='round'/>"
for (x, y) in [(1090, 148), (1150, 128), (1210, 108), (1300, 72), (1205, 196), (1240, 160), (1325, 146), (1350, 110), (1400, 52), (40, 74), (110, 92), (180, 118), (250, 148), (320, 168), (200, 186), (165, 140)]:
    b += blossom(x, y, r.uniform(16, 24), r.choice(["#F7A8C4", "#F48FB6", "#FBC4D8"]))
b += "".join(f"<ellipse cx='{r.uniform(300,1300):.0f}' cy='{r.uniform(200,420):.0f}' rx='6' ry='3.5' fill='#F7A8C4' transform='rotate({r.uniform(0,180):.0f})' opacity='.0'/>" for _ in range(1))
b += "".join(f"<ellipse cx='{x:.0f}' cy='{y:.0f}' rx='6' ry='3.5' fill='#F48FB6' opacity='.85' transform='rotate({a:.0f} {x:.0f} {y:.0f})'/>" for x, y, a in [(r.uniform(320, 1250), r.uniform(200, 430), r.uniform(0, 180)) for _ in range(22)])
LOOKS["spring"] = dict(art=svg(b, sky("s", [(0, "#8ED1F5"), (.6, "#CDEBFA"), (1, "#F2FBFF")])), page="#1E4A35", night="#1E4A35", night2="#2A5E45",
    holly="#E0568F", hollydk="#B83E70", gold="#FFD45C", golddk="#E0B43A", pine="#3E8E4E", frost="#D9F0D2", font='"Baloo 2"',
    h1="color:#1E4A35;text-shadow:0 2px 0 #fff,0 0 18px rgba(255,255,255,.9);font-weight:700", lede="#1E3B2C",
    prev="linear-gradient(180deg,#8ED1F5,#CDEBFA 55%,#77C26E 55%)", motif="✿  ❀  ✿", mcolor="#E0568F")

# ---------- Summer: big sun, turquoise sea, waves, warm sand, a striped beach umbrella
b = "<rect width='1440' height='620' fill='url(#s)'/><circle cx='1080' cy='190' r='95' fill='#FFE66D'/><circle cx='1080' cy='190' r='140' fill='#FFE66D' opacity='.25'/>"
b += "".join(f"<line x1='{1080+math.cos(a)*155:.0f}' y1='{190+math.sin(a)*155:.0f}' x2='{1080+math.cos(a)*195:.0f}' y2='{190+math.sin(a)*195:.0f}' stroke='#FFE66D' stroke-width='8' stroke-linecap='round' opacity='.8'/>" for a in [i*math.pi/8 for i in range(16)])
b += "<path d='M0 400 L1440 400 L1440 620 L0 620Z' fill='#16A6B6'/>"
for i, (y, c) in enumerate([(420, "#2BC0CE"), (450, "#13909E"), (480, "#2BC0CE")]):
    d = f"M0 {y} " + "".join(f"q45 -14 90 0 t90 0 " for _ in range(1)) + "".join(f"q45 -14 90 0 " for _ in range(16))
    b += f"<path d='{d}' stroke='{c}' stroke-width='6' fill='none' opacity='.8'/>"
b += hills(545, 25, "#F6D48B", 9) + hills(590, 15, "#EFC26A", 10)
b += "<path d='M250 560 L265 395' stroke='#7A4A2A' stroke-width='7'/><path d='M170 405 Q265 330 360 405Z' fill='#FF5C5C'/><path d='M205 405 Q265 345 265 330 Q265 345 300 405Z' fill='#fff'/>"
b += "<path d='M300 405 Q330 360 360 405Z' fill='#FFE066'/><path d='M170 405 Q200 360 230 405Z' fill='#FFE066'/>"
b += "<path d='M620 380 l26 -10 26 10Z' fill='#fff' opacity='.9'/><path d='M640 380 l6 -46 22 46Z' fill='#fff'/>"
LOOKS["summer"] = dict(art=svg(b, sky("s", [(0, "#2EC4F1"), (.6, "#9BE3F7"), (1, "#FFF1C2")])), page="#0B4F5C", night="#0B4F5C", night2="#0E6474",
    holly="#FF7A1A", hollydk="#D95F05", gold="#FFE066", golddk="#E6C13D", pine="#0FA3B1", frost="#BFF1F5", font='"Lilita One"',
    h1="color:#FFFFFF;text-shadow:0 3px 0 #0B6F7C,0 0 20px rgba(11,79,92,.55);font-weight:400;letter-spacing:.01em", lede="#06333B",
    prev="linear-gradient(180deg,#2EC4F1,#9BE3F7 50%,#16A6B6 50%,#16A6B6 78%,#F6D48B 78%)", motif="☀", mcolor="#FFE066")

# ---------- Autumn: golden evening, copper hills, round trees, falling leaves
r = random.Random(11)
def leaf(x, y, s, a, c):
    return f"<path d='M{x} {y} q{s*.6} {-s*.6} {s*1.2} 0 q{-s*.6} {s*.6} {-s*1.2} 0Z' fill='{c}' transform='rotate({a} {x} {y})'/>"
b = "<rect width='1440' height='620' fill='url(#s)'/><circle cx='360' cy='230' r='80' fill='#FFD27A' opacity='.85'/>"
b += hills(430, 60, "#9E4A2A", 12, op=.9) + "".join(f"<circle cx='{x}' cy='{430-r.uniform(20,60):.0f}' r='{r.uniform(28,46):.0f}' fill='{r.choice(['#D9642B','#E9A93B','#B8401F'])}'/><rect x='{x-4}' y='{430-r.uniform(10,30):.0f}' width='8' height='60' fill='#4A2418'/>" for x in range(90, 1440, 150))
b += hills(510, 45, "#7A3320", 13) + "".join(f"<circle cx='{x}' cy='{510-r.uniform(30,70):.0f}' r='{r.uniform(36,58):.0f}' fill='{r.choice(['#C2571A','#E08A2E','#9C2F18'])}'/><rect x='{x-5}' y='{510-r.uniform(15,30):.0f}' width='10' height='70' fill='#3A1C12'/>" for x in range(170, 1440, 290))
b += hills(580, 30, "#4E2014", 14)
b += "".join(leaf(r.uniform(80, 1380), r.uniform(60, 400), r.uniform(10, 18), r.uniform(0, 360), r.choice(["#E9A93B", "#D9642B", "#B8401F", "#F2C14E"])) for _ in range(30))
LOOKS["autumn"] = dict(art=svg(b, sky("s", [(0, "#3B2340"), (.45, "#C86B3C"), (1, "#F3B562")])), page="#2B1A14", night="#2B1A14", night2="#3D2519",
    holly="#C2571A", hollydk="#9C4212", gold="#E9A93B", golddk="#C2871E", pine="#7A3320", frost="#F6D9B8", font='"Fraunces"',
    h1="color:#FFF4E2;text-shadow:0 2px 0 #4E2014,0 0 22px rgba(78,32,20,.7);font-weight:800", lede="#FFE9CF",
    prev="linear-gradient(180deg,#3B2340,#C86B3C 55%,#9E4A2A 55%)", motif="🍂", mcolor="#E9A93B")

# ---------- New Year: midnight, gold and pink fireworks over a skyline
r = random.Random(21)
def burst(x, y, rad, c, n=16):
    out = "".join(f"<line x1='{x+math.cos(a)*rad*.25:.0f}' y1='{y+math.sin(a)*rad*.25:.0f}' x2='{x+math.cos(a)*rad:.0f}' y2='{y+math.sin(a)*rad:.0f}' stroke='{c}' stroke-width='3' stroke-linecap='round'/><circle cx='{x+math.cos(a)*rad*1.12:.0f}' cy='{y+math.sin(a)*rad*1.12:.0f}' r='3' fill='{c}'/>" for a in [i*2*math.pi/n for i in range(n)])
    return out + f"<circle cx='{x}' cy='{y}' r='{rad*.12:.0f}' fill='{c}' opacity='.6'/>"
b = "<rect width='1440' height='620' fill='url(#s)'/>" + stars(90, 22, "#fff", 400)
for x, y, rad, c in [(230, 150, 95, "#E7C15A"), (520, 90, 60, "#FF5C8A"), (850, 170, 110, "#7FE3FF"), (1180, 110, 85, "#E7C15A"), (1330, 250, 55, "#FF5C8A"), (640, 280, 50, "#E7C15A")]:
    b += burst(x, y, rad, c)
x = 0; bl = ""
while x < W:
    w = r.uniform(50, 110); h = r.uniform(80, 230); bl += f"<rect x='{x:.0f}' y='{H-h:.0f}' width='{w:.0f}' height='{h:.0f}' fill='#070A22'/>"
    bl += "".join(f"<rect x='{x+6+(j%4)*(w-12)/4:.0f}' y='{H-h+10+(j//4)*18:.0f}' width='5' height='8' fill='#E7C15A'/>" for j in range(int(h/18)*4) if r.random() < .22)
    x += w + r.uniform(0, 8)
b += bl
LOOKS["newyear"] = dict(art=svg(b, sky("s", [(0, "#05071C"), (.6, "#121A52"), (1, "#26307A")])), page="#0B1033", night="#0B1033", night2="#161C4D",
    holly="#FF5C8A", hollydk="#D93E6C", gold="#E7C15A", golddk="#C29A35", pine="#3A47A8", frost="#C9D0FF", font='"Playfair Display"',
    h1="color:#FFF6DC;text-shadow:0 0 6px rgba(231,193,90,.9),0 0 30px rgba(231,193,90,.45);font-weight:800", lede="#E9ECFF",
    prev="radial-gradient(circle at 30% 35%,#E7C15A 0 3px,transparent 4px),radial-gradient(circle at 70% 30%,#FF5C8A 0 3px,transparent 4px),linear-gradient(180deg,#05071C,#26307A)", motif="✺   ✹", mcolor="#E7C15A")

# ---------- Lunar New Year: red sky, gold clouds, hanging lanterns, plum blossom
def lantern(x, y, s):
    return (f"<line x1='{x}' y1='0' x2='{x}' y2='{y-s*.7:.0f}' stroke='#F5C542' stroke-width='2'/>"
            f"<rect x='{x-s*.35:.0f}' y='{y-s*.72:.0f}' width='{s*.7:.0f}' height='{s*.14:.0f}' rx='3' fill='#F5C542'/>"
            f"<ellipse cx='{x}' cy='{y}' rx='{s*.62:.0f}' ry='{s*.62:.0f}' fill='#E01F2B'/>"
            f"<ellipse cx='{x}' cy='{y}' rx='{s*.3:.0f}' ry='{s*.62:.0f}' fill='none' stroke='#F5C542' stroke-width='2' opacity='.8'/>"
            f"<rect x='{x-s*.35:.0f}' y='{y+s*.58:.0f}' width='{s*.7:.0f}' height='{s*.14:.0f}' rx='3' fill='#F5C542'/>"
            f"<path d='M{x-s*.12:.0f} {y+s*.72:.0f} L{x-s*.18:.0f} {y+s*1.15:.0f} M{x:.0f} {y+s*.72:.0f} L{x:.0f} {y+s*1.2:.0f} M{x+s*.12:.0f} {y+s*.72:.0f} L{x+s*.18:.0f} {y+s*1.15:.0f}' stroke='#F5C542' stroke-width='2'/>")
def cloud(x, y, s):
    return f"<path d='M{x} {y} q{s*.2} {-s*.5} {s*.5} {-s*.2} q{s*.25} {-s*.45} {s*.6} {-s*.1} q{s*.45} {-s*.15} {s*.5} {s*.3}Z' fill='none' stroke='#F5C542' stroke-width='3' opacity='.55'/>"
b = "<rect width='1440' height='620' fill='url(#s)'/>"
b += cloud(120, 380, 220) + cloud(900, 330, 260) + cloud(520, 460, 200) + cloud(1150, 470, 230)
for x, y, s in [(160, 170, 80), (380, 110, 60), (1060, 120, 64), (1290, 190, 86), (720, 80, 44)]:
    b += lantern(x, y, s)
b += "<path d='M560 620 C600 540 640 520 700 500 M640 530 C660 500 690 470 740 460' stroke='#4A1A12' stroke-width='8' fill='none' stroke-linecap='round'/>"
b += "".join(blossom(x, y, 14, "#FFD1DC") for x, y in [(700, 500), (740, 460), (670, 515), (610, 560), (720, 480)])
b += hills(600, 20, "#5A0710", 23)
LOOKS["lunar"] = dict(art=svg(b, sky("s", [(0, "#7A0A16"), (.6, "#B3111F"), (1, "#D9343E")])), page="#5A0710", night="#5A0710", night2="#7A0A16",
    holly="#D4141F", hollydk="#A80E17", gold="#F5C542", golddk="#D1A021", pine="#8A1A12", frost="#FFD9A8", font='"Yeseva One"',
    h1="color:#FFE7A8;text-shadow:0 2px 0 #5A0710,0 0 24px rgba(245,197,66,.55);font-weight:400", lede="#FFF0D6",
    prev="radial-gradient(circle at 30% 45%,#E01F2B 0 12px,transparent 13px),radial-gradient(circle at 70% 40%,#E01F2B 0 9px,transparent 10px),linear-gradient(180deg,#7A0A16,#D9343E)", motif="🏮", mcolor="#F5C542")

# ---------- Eid: deep green night, golden crescent and stars, domes and minarets, hanging lanterns
def fanoos(x, y, s):
    return (f"<line x1='{x}' y1='0' x2='{x}' y2='{y-s*.6:.0f}' stroke='#E2B654' stroke-width='2'/>"
            f"<path d='M{x} {y-s*.65:.0f} L{x-s*.3:.0f} {y-s*.3:.0f} L{x-s*.3:.0f} {y+s*.35:.0f} L{x} {y+s*.65:.0f} L{x+s*.3:.0f} {y+s*.35:.0f} L{x+s*.3:.0f} {y-s*.3:.0f}Z' fill='#E2B654'/>"
            f"<path d='M{x} {y-s*.4:.0f} L{x-s*.16:.0f} {y-s*.18:.0f} L{x-s*.16:.0f} {y+s*.25:.0f} L{x} {y+s*.42:.0f} L{x+s*.16:.0f} {y+s*.25:.0f} L{x+s*.16:.0f} {y-s*.18:.0f}Z' fill='#FFE9A6'/>")
b = "<rect width='1440' height='620' fill='url(#s)'/>" + stars(80, 31, "#FFF3C4", 380, 2.2)
b += "<circle cx='1080' cy='150' r='78' fill='#E2B654'/><circle cx='1112' cy='128' r='70' fill='#0B3B38'/>"
for x, y, s in [(180, 150, 70), (330, 95, 50), (1320, 210, 64)]:
    b += fanoos(x, y, s)
sil = "<g fill='#062523'>"
sil += "<path d='M380 620 L380 470 Q500 340 620 470 L620 620Z'/><rect x='470' y='330' width='14' height='30' rx='7'/><path d='M477 300 l6 30 -12 0Z'/>"
sil += "<rect x='300' y='360' width='34' height='260'/><path d='M300 360 Q317 310 334 360Z'/><rect x='312' y='300' width='10' height='20'/>"
sil += "<rect x='666' y='380' width='34' height='240'/><path d='M666 380 Q683 330 700 380Z'/><rect x='678' y='320' width='10' height='20'/>"
sil += "<path d='M760 620 L760 520 Q830 440 900 520 L900 620Z'/><path d='M0 620 L0 560 L280 560 L280 620Z'/><path d='M900 620 L900 545 L1440 545 L1440 620Z'/>"
sil += "<path d='M1000 545 L1000 470 Q1060 400 1120 470 L1120 545Z'/></g>"
b += sil
LOOKS["eid"] = dict(art=svg(b, sky("s", [(0, "#051F1D"), (.6, "#0B3B38"), (1, "#14615A")])), page="#0B3B38", night="#0B3B38", night2="#0E4B47",
    holly="#127A6E", hollydk="#0D5E55", gold="#E2B654", golddk="#BF9334", pine="#127A6E", frost="#CDEDE6", font='"Amiri"',
    h1="color:#FFF3D1;text-shadow:0 0 6px rgba(226,182,84,.7),0 0 26px rgba(226,182,84,.35);font-weight:700", lede="#E8F6F2",
    prev="radial-gradient(circle at 70% 35%,#E2B654 0 11px,transparent 12px),radial-gradient(circle at 75% 30%,#0B3B38 0 10px,transparent 11px),linear-gradient(180deg,#051F1D,#14615A)", motif="✦ ☾ ✦", mcolor="#E2B654")

# ---------- Easter: pastel sky, meadow, painted eggs and tulips
r = random.Random(41)
def egg(x, y, s, c1, c2):
    return (f"<ellipse cx='{x}' cy='{y}' rx='{s*.72:.0f}' ry='{s:.0f}' fill='{c1}'/>"
            f"<path d='M{x-s*.7:.0f} {y-s*.1:.0f} q{s*.35:.0f} {-s*.25:.0f} {s*.7:.0f} 0 t{s*.7:.0f} 0' stroke='{c2}' stroke-width='{s*.16:.0f}' fill='none'/>"
            f"<path d='M{x-s*.62:.0f} {y+s*.35:.0f} L{x+s*.62:.0f} {y+s*.35:.0f}' stroke='{c2}' stroke-width='{s*.1:.0f}' stroke-dasharray='{s*.15:.0f} {s*.12:.0f}'/>")
def tulip(x, y, c):
    return f"<path d='M{x} {y} L{x} {y-70}' stroke='#4FA55A' stroke-width='5'/><path d='M{x} {y-30} q-24 -10 -26 -34 q18 6 26 26' fill='#5FB36A'/><path d='M{x-16} {y-92} L{x-16} {y-66} Q{x} {y-52} {x+16} {y-66} L{x+16} {y-92} L{x+8} {y-80} L{x} {y-96} L{x-8} {y-80}Z' fill='{c}'/>"
b = "<rect width='1440' height='620' fill='url(#s)'/><circle cx='1180' cy='130' r='62' fill='#FFF3B0' opacity='.95'/>"
b += "".join(f"<ellipse cx='{x}' cy='{y}' rx='{rx}' ry='{rx*.35:.0f}' fill='#fff' opacity='.85'/>" for x, y, rx in [(300, 120, 80), (370, 105, 55), (820, 160, 70)])
b += hills(480, 50, "#CFEFC2", 42) + hills(545, 40, "#A9DE97", 43)
b += "".join(tulip(x, 560, r.choice(["#F48FB6", "#FFD45C", "#B79CF2", "#FF9F7A"])) for x in range(60, 1440, 120))
b += hills(600, 22, "#8ACB79", 44)
for x, s, c1, c2 in [(250, 40, "#B79CF2", "#FFF3B0"), (330, 32, "#FFD45C", "#F48FB6"), (1050, 44, "#8FD3F4", "#FFFFFF"), (1140, 34, "#F48FB6", "#B79CF2"), (1210, 38, "#FFF3B0", "#7BC67E"), (700, 30, "#FF9F7A", "#FFF3B0")]:
    b += egg(x, 585 - s * .6, s, c1, c2)
LOOKS["easter"] = dict(art=svg(b, sky("s", [(0, "#CBB8FF"), (.6, "#EDE3FF"), (1, "#FFF6E0")])), page="#3B2A66", night="#3B2A66", night2="#4A367D",
    holly="#8C6BD6", hollydk="#6E50B8", gold="#F7C948", golddk="#D9A928", pine="#5FB36A", frost="#E6DBFF", font='"Baloo 2"',
    h1="color:#3B2A66;text-shadow:0 2px 0 #fff,0 0 18px rgba(255,255,255,.9);font-weight:700", lede="#33245A",
    prev="linear-gradient(180deg,#CBB8FF,#EDE3FF 55%,#A9DE97 55%)", motif="🥚 🌷", mcolor="#8C6BD6")

# ---------- Halloween: purple night with an orange horizon, huge moon, bats, bare tree, grinning pumpkins (not gory)
def bat(x, y, s):
    return f"<path d='M{x} {y} q{-s*.3:.0f} {-s*.35:.0f} {-s:.0f} {-s*.2:.0f} q{s*.25:.0f} {s*.15:.0f} {s*.2:.0f} {s*.45:.0f} q{s*.25:.0f} {-s*.1:.0f} {s*.4:.0f} {s*.05:.0f} q{s*.15:.0f} {-s*.2:.0f} {s*.4:.0f} {-s*.3:.0f} q{s*.25:.0f} {s*.1:.0f} {s*.4:.0f} {s*.3:.0f} q{s*.15:.0f} {-s*.15:.0f} {s*.4:.0f} {-s*.05:.0f} q{-s*.05:.0f} {-s*.25:.0f} {s*.2:.0f} {-s*.45:.0f} q{-s*.7:.0f} {-s*.05:.0f} {-s:.0f} {s*.2:.0f}Z' fill='#0B0414'/>"
def pumpkin(x, y, s):
    return (f"<ellipse cx='{x-s*.35:.0f}' cy='{y}' rx='{s*.5:.0f}' ry='{s*.62:.0f}' fill='#E8650F'/><ellipse cx='{x+s*.35:.0f}' cy='{y}' rx='{s*.5:.0f}' ry='{s*.62:.0f}' fill='#E8650F'/>"
            f"<ellipse cx='{x}' cy='{y}' rx='{s*.55:.0f}' ry='{s*.68:.0f}' fill='#FF7A1A'/><rect x='{x-s*.07:.0f}' y='{y-s*.85:.0f}' width='{s*.14:.0f}' height='{s*.25:.0f}' rx='3' fill='#3F6B2A'/>"
            f"<path d='M{x-s*.38:.0f} {y-s*.15:.0f} l{s*.14:.0f} {-s*.18:.0f} {s*.14:.0f} {s*.18:.0f}Z M{x+s*.1:.0f} {y-s*.15:.0f} l{s*.14:.0f} {-s*.18:.0f} {s*.14:.0f} {s*.18:.0f}Z' fill='#FFE08A'/>"
            f"<path d='M{x-s*.4:.0f} {y+s*.15:.0f} Q{x} {y+s*.5:.0f} {x+s*.4:.0f} {y+s*.15:.0f} Q{x} {y+s*.3:.0f} {x-s*.4:.0f} {y+s*.15:.0f}Z' fill='#FFE08A'/>")
b = "<rect width='1440' height='620' fill='url(#s)'/>" + stars(50, 51, "#fff", 300)
b += "<circle cx='980' cy='220' r='130' fill='#FFE8A3'/><circle cx='940' cy='190' r='20' fill='#F2D27E' opacity='.6'/><circle cx='1020' cy='260' r='14' fill='#F2D27E' opacity='.6'/>"
b += "".join(bat(x, y, s) for x, y, s in [(880, 160, 46), (1080, 120, 38), (300, 140, 34), (420, 90, 26), (1260, 200, 30)])
b += hills(520, 50, "#2A1240", 52) + "<path d='M210 520 L222 330 M216 420 L160 360 M219 380 L280 320 M218 450 L270 420 M160 360 L140 330 M280 320 L300 300' stroke='#0B0414' stroke-width='12' stroke-linecap='round'/>"
b += hills(590, 25, "#12081F", 53) + pumpkin(420, 560, 60) + pumpkin(520, 575, 40) + pumpkin(1150, 565, 54) + pumpkin(1240, 580, 34)
LOOKS["halloween"] = dict(art=svg(b, sky("s", [(0, "#12061F"), (.55, "#3D1A5C"), (.85, "#8A3B6E"), (1, "#F28C28")])), page="#150A24", night="#150A24", night2="#241238",
    holly="#FF7A1A", hollydk="#D95F05", gold="#B98CFF", golddk="#8A5FD8", pine="#3F6B2A", frost="#E6D2FF", font='"Creepster"',
    h1="color:#FF9A3C;text-shadow:0 3px 0 #12061F,0 0 24px rgba(255,122,26,.6);font-weight:400;letter-spacing:.03em", lede="#F3E6FF",
    prev="radial-gradient(circle at 70% 40%,#FFE8A3 0 14px,transparent 15px),linear-gradient(180deg,#12061F,#3D1A5C 70%,#F28C28)", motif="🎃", mcolor="#FF7A1A")

# ---------- Diwali: deep plum night, marigold garlands, sparkles, a row of glowing diyas, a rangoli
def diya(x, y, s):
    return (f"<ellipse cx='{x}' cy='{y-s*.55:.0f}' rx='{s*.6:.0f}' ry='{s*.8:.0f}' fill='#FFB02E' opacity='.18'/>"
            f"<path d='M{x} {y-s*.95:.0f} Q{x+s*.18:.0f} {y-s*.55:.0f} {x} {y-s*.3:.0f} Q{x-s*.18:.0f} {y-s*.55:.0f} {x} {y-s*.95:.0f}Z' fill='#FFD45C'/>"
            f"<path d='M{x-s*.55:.0f} {y-s*.28:.0f} Q{x} {y+s*.35:.0f} {x+s*.55:.0f} {y-s*.28:.0f}Z' fill='#C2410C'/><path d='M{x-s*.55:.0f} {y-s*.28:.0f} L{x+s*.55:.0f} {y-s*.28:.0f}' stroke='#FFB02E' stroke-width='3'/>")
b = "<rect width='1440' height='620' fill='url(#s)'/>" + stars(70, 61, "#FFE9A6", 420, 2.4)
for k, y0 in [(0, 30), (1, 55)]:
    pts = [(x, y0 + 40 * math.sin(x / 1440 * math.pi * 3 + k)) for x in range(0, 1460, 22)]
    b += "".join(f"<circle cx='{x:.0f}' cy='{y:.0f}' r='9' fill='{['#FF9F1C','#FFB02E','#E0218A'][(i+k)%3]}'/>" for i, (x, y) in enumerate(pts))
cx, cy = 720, 600
b += "".join(f"<circle cx='{cx}' cy='{cy}' r='{rr}' fill='none' stroke='{c}' stroke-width='10' stroke-dasharray='{d}' opacity='.9'/>" for rr, c, d in [(150, "#E0218A", "30 14"), (118, "#FFB02E", "18 10"), (86, "#2EC4B6", "12 10"), (54, "#FFD45C", "8 8")])
b += "<rect x='0' y='575' width='1440' height='45' fill='#3A0E3F'/>"
b += "".join(diya(x, 578, 34) for x in list(range(60, 560, 90)) + list(range(900, 1440, 90)))
b += "".join(f"<path d='M{x} {y-9} L{x+2} {y-2} L{x+9} {y} L{x+2} {y+2} L{x} {y+9} L{x-2} {y+2} L{x-9} {y} L{x-2} {y-2}Z' fill='#FFE9A6'/>" for x, y in [(240, 220), (520, 300), (960, 190), (1180, 320), (380, 380), (1300, 140)])
LOOKS["diwali"] = dict(art=svg(b, sky("s", [(0, "#1A0630"), (.6, "#3A0E5E"), (1, "#6A1A6E")])), page="#2A0B45", night="#2A0B45", night2="#3A1060",
    holly="#E0218A", hollydk="#B5156D", gold="#FFB02E", golddk="#DB8B12", pine="#6A1A6E", frost="#FFD9EE", font='"Yatra One"',
    h1="color:#FFE9A6;text-shadow:0 0 8px rgba(255,176,46,.8),0 0 30px rgba(224,33,138,.45);font-weight:400", lede="#FFEFF8",
    prev="radial-gradient(circle at 25% 80%,#FFD45C 0 4px,transparent 5px),radial-gradient(circle at 50% 80%,#FFD45C 0 4px,transparent 5px),radial-gradient(circle at 75% 80%,#FFD45C 0 4px,transparent 5px),linear-gradient(180deg,#1A0630,#6A1A6E)", motif="✦ ✧ ✦", mcolor="#FFB02E")

out = ["/* ==========================================================================",
       "   SEASONAL AND FESTIVAL LOOKS (11 Dec 2026), made by scripts/gen-seasons.py: Winter, Spring, Summer, Autumn,",
       "   New Year, Lunar New Year, Eid, Easter, Halloween and Diwali. Each is a palette, a display font and the header",
       "   scenery drawn as one SVG. The landing page picks one by itself (lib/seasons.js); anyone can pick one as their",
       "   own look. Pages under the header stay deep-coloured, so text on the page reads the same as in Christmas Eve.",
       "   Original artwork, not tied to any brand or character.",
       "   ========================================================================== */"]
for k, L in LOOKS.items():
    S = f'[data-skin="{k}"]'
    out.append(f"{S}{{--{k}-art:{L['art']};"
               f"--night:{L['night']};--night-2:{L['night2']};--holly:{L['holly']};--holly-dk:{L['hollydk']};--gold:{L['gold']};--gold-dk:{L['golddk']};"
               f"--frost:{L['frost']};--pine:{L['pine']};--page:{L['page']};--font-display:{L['font']},\"Figtree\",system-ui,sans-serif}}")
    out.append(f"{S} body{{background-color:var(--page);background-image:radial-gradient(ellipse at 50% 0%,color-mix(in srgb,var(--holly) 14%,transparent),transparent 60%)}}")
    out.append(f"{S} .topbar{{background:color-mix(in srgb,var(--page) 90%,transparent);border-bottom:2px solid var(--holly)}}")
    raw = urllib.parse.unquote(L["art"]); import re as _re
    stops = _re.findall(r"stop offset='([\d.]+)' stop-color='(#[0-9A-Fa-f]{6})'", raw)
    grad = "linear-gradient(180deg," + ",".join(f"{c} {float(o)*100:.0f}%" for o, c in stops) + ")"
    # The sky fills the whole header and the scenery sits along its bottom (the landing page's header is tall).
    out.append(f"{S} .scene{{background:var(--{k}-art) center bottom/max(100%,900px) auto no-repeat,{grad}}}")
    out.append(f"{S} .scene svg.sky{{display:none}}" + ("" if L.get("flakes") else f"{S} .scene .flake{{display:none}}"))
    out.append(f"{S} .scene h1{{{L['h1']}}}")
    out.append(f"{S} .scene .lede,{S} .scene .proof span{{color:{L['lede']};text-shadow:none}}")
    out.append(f"{S} .card.wrapped{{border-top:4px solid var(--holly)}}")
    out.append(f"{S} .card h2{{font-family:var(--font-display)}}")
    out.append(f"{S} .btn.gold{{background:var(--gold);border-color:var(--gold);color:#1B1B1B}}")
    out.append(f"{S} .dash-now{{background:linear-gradient(135deg,var(--night-2),var(--holly-dk))}}")
    out.append(f"{S} .ss-logo svg [fill=\"#C0283C\"]{{fill:var(--holly)}}")
    out.append(f"{S} .ld-xmas{{font-size:0}}{S} .ld-xmas::after{{content:\"Just a moment…\";font-size:1rem}}")
    out.append(f".sk-prev-{k}{{background:{L['prev']}!important}}.sk-prev-{k}::after{{content:\"{L['motif']}\";position:absolute;top:6px;left:0;right:0;text-align:center;color:{L['mcolor']};font-size:.8rem;letter-spacing:.15em}}")
# Light header scenes: the hero's buttons and small print sit on a bright sky, so give them their own colours.
for k in ["spring", "summer", "easter"]:
    S = f'[data-skin="{k}"]'
    out.append(f"{S} .scene .hero-jingle,{S} .scene .jingle-btn,{S} .scene .btn.ghost-light{{color:#1E2A2C;border-color:rgba(30,42,44,.4);background:rgba(255,255,255,.55)}}{S} .scene .proof b{{color:var(--holly-dk)}}")
out.append(".sk-group{margin:1.4rem 0 .1rem;font-size:1rem}")
# On phones the landing page's header is tall (the walk-through and the invite box sit inside it), so leave room at
# its foot for the scenery to show instead of hiding behind the invite box.
out.append("@media (max-width:900px){" + ",".join(f'[data-skin="{k}"] .landing .scene .inner' for k in LOOKS) + "{padding-bottom:300px}}")
# On wide screens: the scenery as a 400px band along the foot of the landing header, under the content.
out.append("@media (min-width:901px){" + ",".join(f'[data-skin="{k}"] .landing .scene' for k in LOOKS) + "{background-size:max(100%,1100px) 400px,auto}"
           + ",".join(f'[data-skin="{k}"] .landing .scene .inner' for k in LOOKS) + "{padding-bottom:260px}}")
pathlib.Path(__file__).resolve().parent.parent.joinpath("app", "skins-seasons.css").write_text("\n".join(out) + "\n")
print("ok", {k: len(v["art"]) for k, v in LOOKS.items()})
