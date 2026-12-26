# From idea to scroll film

## Where the pictures come from

| Source | Good for | Watch for |
|---|---|---|
| The client's own footage | Places, people, making things | Ask for one slow, continuous shot. Cuts break the illusion of a camera |
| Blender render | Products, objects, materials, impossible moves | Hours of computer time. Look development matters more than modelling |
| Real-time 3D (three.js) | Things people turn or configure | Weak phones, and softer light than a render |
| Generated video | Mood, landscapes | Check the tool's licence, inspect every frame, never pass it off as a real place, person or product |

Turn footage into frames with ffmpeg:

```bash
ffmpeg -i shot.mp4 -vf "fps=24,scale=1280:-2" -c:v libwebp -quality 82 frames/d/f%03d.webp
```

## The camera

- Begin close and strange, so people lean in. End wide and clear, so they understand.
- Place five or six camera keys by hand: what it looks at, where it stands, tilt, lens, focus. Run a smooth curve through them.
- Move along something: a blade, a road, a row. A camera with nothing to follow drifts.
- Change one large thing on the way: temperature, time of day, weather, open or closed. In Harrow a single number, the heat, drives the glow, the room light and the reading in the corner.
- Shallow focus near, deep focus far.
- Leave an empty area in each held frame. That is where the words go.

## Pacing

About 120 frames over 700 to 800svh of scroll works for one film. Map scroll to film time through a list of pairs, flat where people read and steep between:

```js
const BEATS = [[0,0],[.10,.07],[.17,.16],[.30,.25],[.38,.40],[.52,.50],[.585,.605],[.68,.635],[.75,.775],[.84,.80],[.95,1],[1,1]];
```

Ease the position a little towards the scrollbar. Never change the scrollbar itself. With fast camera moves, 120 frames can look stepped, so render more frames for that part.

## Rendering

On a four-core processor without a graphics card, Harrow took about 16 seconds a frame at 1280 by 720 with 28 samples and denoising, so roughly half an hour for 120 frames. A graphics card is many times faster.

Work cheaply for as long as possible: 800 by 450 stills for the look, 480 by 270 with 8 samples for the animatic. Render the final frames once, and make the script skip frames that already exist so you can stop and continue.

For phones, change the framing: pull back, centre the subject and let tall things stand up.

## Compression and loading

WebP at quality 82 to 88 gave 20 to 40 KB a frame. Dark, soft pictures compress well, and noise does not, so denoise. Load the first and last frames, then every 32nd, 16th, 8th and so on, six at a time. A fast scroll then always finds a neighbour to show. Keep images, not decoded bitmaps, because 120 decoded frames can fill a phone's memory.

## The live layer

Frames are fixed, so add one thing that is alive: embers born from the hot blade, dust in a beam, rain on a lens. It should come from the scene, grow and fade with the film, drift with the scroll speed and move away from the pointer. Draw it on a second canvas and stop it when it is off screen.

## Words

Few and short. A headline states what the picture proves, and one or two sentences add a fact. If a line would still make sense without the picture, it is probably filler. Say plainly when a brand or product is invented.
