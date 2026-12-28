# CANNONBALL

Hide your king. Guess where the others are hiding. Fire.

**[Play it here](https://rquw.github.io/cannonball/)**

![](preview.jpg)

One screen is the host and shows the sea. Phones join it, and whoever sits at the screen can play right there. Two to eight castles, bots fill the empty ones.

## A round

1. Put your king on one of five spots. Nobody sees which.
2. Pick a castle and tap where the ball should land. It lands there.
3. Everybody fires at once, and the camera goes from castle to castle.

Three hearts each, and a round never costs more than one. Castles stay broken unless you give up your shot to rebuild. Without hearts you keep firing from your boat, and one hit brings you back. Later in the match there are balloons with an extra heart, two balls per round, rising water and a few surprises.

## Join

With a phone: scan the code, or open the page and type the five digits.

At the screen itself: click JOIN HERE. If nobody else is there, START is enough.

**LOCAL**: everybody is in the room and looks at the same screen. In the same wifi the phones talk to the screen directly.

**ONLINE**: everybody is somewhere else and sees the game on their own screen. Copy the link and send it to them.

More people than castles? The rest shares one. Its cannon goes where most of them aim.

## For streams

Turn on ONLINE and leave the code on screen. Your address stays private, all traffic goes through the server. The game goes on when another window covers it. Click on a player to remove them.

## Download

[Mac](https://github.com/rquw/cannonball/releases/latest/download/CANNONBALL-Mac.zip) (macOS 13 or newer) and [Windows](https://github.com/rquw/cannonball/releases/latest/download/CANNONBALL-Windows.zip) (10 or newer). Same game. LOCAL then runs in your wifi only and also works without internet.

The apps are not signed. On a Mac: open it once, then System Settings, Privacy & Security, Open Anyway. On Windows: More info, Run anyway. If your computer asks about incoming connections, allow them, otherwise phones cannot join.

## How it works

No engine. The castles are made of loose blocks. A small physics engine in C++, compiled to WebAssembly, decides what holds and what falls. WebGL draws it, with shadows and water. The path of every ball is worked out backwards from the mark, so it lands where you aimed. Online players get a live picture of the host's screen.

- `physics/` blocks, balls and castles, `physics/build.sh` makes `cannon.wasm`
- `js/game.js` the rules
- `js/scene.js`, `js/render.js`, `js/shaders.js`, `js/hud.js` everything you see
- `js/host.js`, `js/pad.js`, `js/aim.js` the screen and the phone
- `js/live.js` the live picture
- `js/rooms.js` connections, `app/` the downloads. The room server is the one from [HOOKED](https://github.com/rquw/hooked/tree/main/server).

To run it: any static web server in this folder, for example `python3 -m http.server`.

The code is there to read and to learn from. The sounds belong to the game and may not be used on their own.
