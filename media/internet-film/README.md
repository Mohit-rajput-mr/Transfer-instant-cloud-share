# How does the internet work? (and why do we even need it?)

The owner gave the topic and the questions (no reference): how the internet works, why it is invisible, what makes live
updates, download / upload, who made it and why, why a phone doesn't come with internet built in, and why we need it at
all — asked as simple, slightly silly questions, answered so a small child can follow. The script, the story order, every
shot, the 3D world and the sound are our own.

Made in **Blender** (bpy 5.3, Cycles), vertical 800×1422, 24 fps, ~2:34. A curious voice asks, a calm voice answers:
- a man at his window watching a live game on his phone → x-ray: no video inside → the video lives in a data centre;
- out of his window: radio waves (rings) to the cell tower across the street, down its cable, under the street as light;
- the sea floor: the cable, its cut end (plastic, copper, steel wires, steel tube, the glass threads);
- one glass thread beside a human hair: light pulses; light on = 1, light off = 0;
- the video frame cut into pieces, each in an envelope with an address (packets); a router reading the addresses;
- back on the phone: the pieces in order, it plays; download (blue rings in) / upload (orange rings out, the
  OrbiTransfer app sending a photo); streaming = downloading just ahead (the grey buffer bar);
- a stadium at night: the TV camera uploads the game piece by piece; the goal; millions of phones light up on the globe;
- 1969: the four ARPANET computers (UCLA, SRI, UCSB, Utah) on the globe; a lab with the packet switch and a teletype
  printing "LO" before the crash; 1974: the paper with the shared rules; 1989: the first kind of web page;
- the world's networks of networks; the phone's radio inside; a cable ship laying cable; the SIM card and Wi-Fi as tickets;
- why we need it: what you want lives on other computers → light racing under the ocean, round the world, in under a second.

## Claims (all said by the voice, `source/vo/lines.json`)
- Phones reach a cell tower by radio waves, which are light our eyes can't see (electromagnetic waves).
- From towers and homes, data mostly travels as light pulses in glass fibres, under streets and under the sea.
- Deep-sea cables are about garden-hose thick (~2 cm); a fibre's glass is 0.125 mm across, about a hair's width.
- Light in glass travels ~200,000 km/s: the Earth's ~40,000 km circumference in about 1/5 s.
- Digital data is ones and zeros (light on / off, simplified: real links also use brightness levels and phase).
- Data is split into packets with addresses; routers forward each one; the phone reassembles them in order.
- Live video: the broadcaster uploads it as it happens, and servers send it to many viewers at once.
- 1969: ARPANET linked four computers (UCLA, SRI, UCSB, Utah) to share computing; the first message "LOGIN" crashed after
  "LO" (29 October 1969). Vint Cerf and Bob Kahn published the TCP/IP design in 1974 ("A Protocol for Packet Network
  Intercommunication"). Tim Berners-Lee invented the World Wide Web in 1989; CERN released it royalty-free (1993).
- No one owns the internet: it is tens of thousands of independent networks that agree to connect.
- Phones have radios; the networks (towers, cables, ships) are built by companies, paid through SIM plans and Wi-Fi bills.

## Simplifications
- Scales change between stations under a colour flash; the fibre scene is 1 unit = 10 µm, the globe 1 unit = 1000 km.
- Radio waves are drawn as glowing rings; light pulses as glowing beads; packets as paper envelopes "To: your phone".
- The cable routes on the globe are real landing areas joined by simplified paths. The 1969 lab, its cabinet ("IMP 1"),
  the teletype and the 1989 computer are generic (no real product or logo).

## Brand (inside scenes, no end card)
"OrbiTransfer" on a poster in his room, on his phone (the app sending a photo), and on the data centre's screen.

## Credits
- Person: Microsoft Rocketbox avatar Male_Adult_05 (MIT).
- Textures and light: Poly Haven, CC0 — asphalt 02, red brick 03, laminate floor 02, plastered wall 04, concrete wall 008,
  concrete floor worn 001, metal plate 02, rusty metal 02; HDRIs shanghai bund, photo studio 01.
- Land outlines for the globe: Natural Earth (public domain).
  (`source/fetch_assets.py` downloads them; not committed.)
- Font: Archivo (SIL OFL), instanced to `source/fonts/`.
- Voice: Chatterbox (the questions in its own voice, the answers cloned from our own reference), every take checked by
  faster-whisper. Sound and music synthesized in code (`source/sfx.py`).
