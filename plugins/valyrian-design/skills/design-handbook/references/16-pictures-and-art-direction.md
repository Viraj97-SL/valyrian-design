# 16. Pictures and art direction

## In short

- On most sites that sell something, the picture does the persuading. A weak one cannot be saved by type or colour.
- Get light right first. **Size** of the light sets how hard the shadows are. **Direction** sets whether the shape shows.
- **Distance** sets perspective. Step back and zoom in for products and faces.
- One surface, one background, one light direction and one colour treatment across a set.
- Write a shot list before the layout: hero, macro, in use, from above, dramatic crop.
- Give text its own calm area. Never lay it over busy detail and hope.
- Serve AVIF or WebP with a JPEG fallback, several widths, a phone crop, and set `width` and `height`.
- Alt text says what the picture tells the reader. Decoration gets `alt=""`.
- No picture is better than a false one.

## The problem

A small pottery has good jugs and a tidy website. It still looks cheap. The photographs were taken on the kitchen table, under the ceiling lamp, with the flash on. The jug looks like flat brown plastic. Behind it are a kettle and the edge of a tea towel. Each picture is a different colour.

Someone suggests a new typeface. It will not help. The visitor cannot pick the jug up, so the picture has to tell them about weight, glaze, size and care. When the picture looks careless, they assume the jug is too.

The opposite failure is just as common. The site uses polished library pictures of hands, laptops and coffee. Nothing is wrong with any of them, and none of them is about this business.

**Art direction** means deciding what the pictures must say, and making each choice serve that. You can do it without owning a camera.

## Theory from zero

### Light

A photograph records light bouncing off things. Three properties of the light do most of the work.

**1. Size, as seen from the object.** A small light, such as a bare bulb, a phone flash or the midday sun, comes from nearly one point. Shadows have sharp edges and shiny things get small hard dots. A large light, such as a window or a cloudy sky, comes from many directions at once. Light wraps round the object, shadows have soft edges and reflections become broad shapes. Moving a lamp closer makes it larger *to the object*, so it gets softer.

**2. Direction.** Imagine a clock face seen from above, with the object in the middle and the camera at six.

| Light at | Effect | Good for |
|---|---|---|
| 6 (at the camera) | Flat. Shadows fall behind, out of sight or as a black outline | Documents, flat art |
| 7 to 9 (front side) | Shape and texture appear | Most things, the safe choice |
| 10 to 11 (back side) | Bright edges, glow through thin or clear things | Drinks, food, glass, steam |
| 12 (directly behind) | Silhouette | Shape alone |

**3. Distance.** A near light fades quickly across a scene. A far light is even. With one near window, one side of a table is brighter than the other.

A **fill** is anything that sends light back into the shadow side. A sheet of white paper is enough. A black card does the opposite and deepens an edge.

The same jug, four ways:

![Four renders of one glazed jug. Light at the camera flattens it; a small side light gives a hard shadow; a large side light gives soft rounded shading; light from behind darkens the front.](16-light.webp)

These are computer renders made for this chapter, so only the light changes between them. Picture 3 is where to start. Look at its reflection: a large light makes a large bright patch, and that patch describes the curve of the belly.

**Shiny things** show what surrounds them. You do not light a mirror-like object, you choose what it reflects: large white sheets for soft bright bands, black card for dark edges. Glass is usually lit from behind or the side, so that its edges show.

### Lens and distance

Things near the camera look bigger than things far from it. Stand very close and the near part of an object is much nearer than the far part, so it swells. Step back and the difference shrinks.

![Three renders of a carton and a tin. Close with a wide lens, the carton's front swells and the tin looks small; further back with longer lenses the carton's sides straighten and the tin looks larger.](16-lens.webp)

In all three the carton fills about the same amount of the frame. What changed is where the camera stood, and the lens was changed to match. So it is **distance** that changes the shape. The lens only decides how much fits in.

The millimetres are **focal length** on a full-frame camera: small numbers see wide, large numbers see narrow. A phone's main lens is wide. For a product or a face, step back and use the 2× or longer lens if the phone has one. Wide lenses suit rooms and landscapes, with the camera held level so walls stay upright.

**Depth of field** is how much is sharp from front to back. It gets thinner when you move closer or open the lens wider (a smaller f-number). A soft background separates the subject. Too thin, and the reader cannot see what they are buying.

### Angle

| Camera height | Says | Use for |
|---|---|---|
| Eye level of the object | Presence, stature | Bottles, furniture, buildings, people |
| About 45 degrees | How you would see it at a table | Plates of food, open boxes, devices |
| Straight down | Order, parts, pattern | Ingredients, kits, flat things |
| Low, looking up | Size and drama | Architecture, one hero object |

### Surface and background

The surface is what the thing rests on. The background is what is behind it. Both say where it belongs.

- Take them from the subject's own world: the potter's bench, unbleached linen, slate.
- Choose something quieter than the subject, in tone and texture.
- Keep a **contact shadow**, the thin dark line where object meets surface. Without it things float.
- A plain seamless sweep shows shape best. A real setting shows scale and life. A set usually needs both.

### Crop

The crop decides what the picture is about.

- Fill the frame, or leave space on purpose. A small object lost in the middle reads as a snapshot.
- Cut boldly or not at all. A handle cut off by 3 px looks like a mistake.
- For people, avoid cutting at joints.
- Leave room on one side if words will go there.
- The rule of thirds, placing the subject a third of the way across, is a useful first try and not a law. A centred subject with perfect symmetry is also strong.

### Colour

- Set **white balance** so that white things look white, or deliberately warm. Mixed daylight and lamps give two colours at once. Turn the lamps off.
- One treatment for the whole set: same warmth, same contrast, same depth of black.
- Products must be true to colour. A jug that arrives a different shade from its picture is a broken promise.
- Take the page's accent from the picture, not the other way round ([chapter 3](03-colour.md)).

## Picture and type on one page

Decide which leads. If both shout, neither is heard.

| Arrangement | When | Watch for |
|---|---|---|
| Side by side | Product pages, most heroes | The object should face or lean into the text |
| Text in the picture's empty area | A shot made with space for it | The crop on a phone may move the space away |
| Text below the picture | Phones, anything detailed | The safest choice |
| Text over a solid or graded panel | Pictures you cannot control | Keep the panel strong enough |
| Very large type behind or around a cut-out | One bold campaign moment | Rarely worth the work, and hard on small screens |

Text over a picture must still reach 4.5:1 against the **lightest** pixel behind it. You cannot check that by eye, so put something predictable under the words:

```html
<style>
  .hero { display: grid; max-width: 60rem; }
  .hero > * { grid-area: 1 / 1; }
  .hero img { width: 100%; height: 100%; object-fit: cover; object-position: 70% 40%; }
  .hero div { align-self: end; justify-self: start; padding: 1rem 1.25rem; max-width: 24rem;
              background: rgb(0 0 0 / .68); color: #fff; }
  .hero h1 { margin: 0; font: 600 1.75rem/1.15 system-ui, sans-serif; }
</style>
<div class="hero">
  <img src="jug-1200.jpg" width="1200" height="800" alt="Brown stoneware jug with a wide spout">
  <div><h1>One jug, thrown by hand</h1></div>
</div>
```

With a black panel at 68% over pure white, white text is still about 7.8:1, so it passes whatever the picture does.

## The shot list

A **shot list** is a table of pictures you need, written before anyone takes one. It stops the common result: forty similar photographs and no detail.

Five shots cover most pages.

| Shot | Its job | Typical place |
|---|---|---|
| **Hero** | Say what this is, at once | Top of the page |
| **Macro** | Prove the quality: grain, stitch, bubble | Beside a claim about making |
| **In use** | Show size and life: a hand, a room, a task | Middle of the page |
| **From above** | Lay out parts, choices or process | Contents, menu, "what you get" |
| **Dramatic crop** | Mood and rhythm, a fragment run large | Between sections |

### Twelve trades

These are starting points, not rules.

| Trade | Hero | Macro | In use | From above | Dramatic crop |
|---|---|---|---|---|---|
| Food | The finished dish, side-back light | Crumb, gloss, steam | A hand breaking or serving | Ingredients or the laid table | The cut face, edge to edge |
| Drink | Bottle and poured glass, back light | Bubbles, condensation | The pour | Glasses and garnish | Liquid and rim only |
| Fragrance | Bottle, large soft side light | Cap, label, glass thickness | A wrist or neck | Raw materials beside the bottle | Light through the liquid |
| Jewellery and watches | Piece at a slight angle, on a plain ground | Setting, dial, hallmark | Worn, to show size | The collection in a row | Curve of the metal with one highlight |
| Furniture | Whole piece at its own eye level | Joint, weave, end grain | In a room with a person | Plan view or the parts before assembly | One leg or arm, large |
| Architecture | The building, camera level, low sun | Material junction | People at the entrance or inside | Aerial or plan drawing | A corner against the sky |
| Hotels | The room or view you actually get | Linen, tap, key | A guest at breakfast | The tray or the site plan | A window edge with morning light |
| Fashion | Full garment, worn | Cloth and stitching | Movement | Flat lay with sizes | Collar, cuff or hem |
| Software | The real screen with realistic sample data | One control, enlarged | A person using it where they work | The whole workspace or flow | One chart or panel running off the edge |
| Hardware | Product at three quarters, clear edges | Ports, buttons, finish | Fitted or held | Everything in the box | A vent or lens, large |
| Professional services | A named person at their real work | Their tools: notes, drawings | A real meeting, with consent | The documents of a job, private details removed | Hands at work |
| Charities | A person doing something, shown with dignity | An object that stands for the work | The service in action | Where the money goes: kits, parcels | A face, only with informed consent |

For software, a screenshot is the product. Use real interface and sample data labelled as sample. For charities, ask whether the person would be glad to see the picture in ten years. Get written consent, and a parent's or guardian's for children.

## Briefing a photographer

A brief fits on one page.

1. **The job of the pictures**, in a sentence: "Show that each jug is made by hand and holds a family's worth of water."
2. **Who looks at them**, and on what screen.
3. **The shot list**, with shape for each: landscape, portrait, square, and where text must go.
4. **Light and mood**, shown with a few reference pictures and a sentence on what you like in each. References guide. They are not to be copied.
5. **Consistency**: background, surface, height, direction of light.
6. **Delivery**: file type, size, colour profile (sRGB for the web unless agreed), names, date.
7. **Rights**: where you may use them, for how long, whether you may crop or retouch, and the credit. Do not assume that paying for a shoot makes the copyright yours. Check the law where you are, and get the terms in writing.
8. **People and places**: who arranges consent and permission.

Ask for a few test frames early. Changing the background after sixty pictures is expensive.

## When all you have is phone photos

### Choose

Sort quickly in three passes.

1. **Reject** the blurred, the shaken and the flash-lit.
2. **Keep** those with light from one side, a clean edge around the subject and a whole contact shadow.
3. **Pick** the few that show different things. Two near-identical pictures are one picture.

Ask for the original files. A picture sent through a chat app has often been shrunk.

### Rescue

Work in this order, and stop when it looks natural.

| Step | Fixes | Limit |
|---|---|---|
| Straighten and correct perspective | Leaning walls, tilted tables | Strong correction stretches things |
| Crop | Clutter at the edges | Do not crop below the width you need |
| White balance | Orange or blue cast | Two light colours cannot both be fixed |
| Exposure and highlights | Too dark or too bright | Burnt white areas hold no detail |
| Gentle contrast | Flat, grey look | Keep shadow detail |
| Remove small specks | Crumbs, dust | Never remove a flaw the buyer will receive |
| Light sharpening, last | Soft detail | Cannot repair blur |

Do not invent. Adding steam, ingredients, people or a room that was not there turns a record into a claim.

### Reshoot in ten minutes

Often it is quicker to ask the owner to do this:

1. Wipe the lens.
2. Put the object near a window, out of direct sun. Turn the room lights off.
3. Window to one side. White paper on the other.
4. Stand the object on a plain board, with another behind it.
5. Step back, use 2×, hold the phone at the object's height or 45 degrees.
6. Tap to focus on the nearest important part, and drag the exposure down a little.
7. Rest the phone on something. Take five.

## When to render instead

A **render** is a picture computed from a 3D model, like the two above.

| Render when | Photograph when |
|---|---|
| The product does not exist yet, and you say so | The product exists and can be borrowed |
| Many colours or options must match exactly | Food, people, places, hand-made variation |
| You need an impossible view: cut open, exploded | Trust depends on it being real |
| The reader will turn or configure it | Nobody can model the material convincingly |

A render must not promise what the object is not. Label concept images. Never present a generated or rendered person, workshop or customer as real. A poor render looks worse than a fair photograph: it needs believable materials, soft large lights, small imperfections and a contact shadow.

## Preparing the files

### Sizes

Export from the largest original. Never enlarge. A useful ladder is 480, 800, 1200, 1600 and 2400 px wide, stopping at what the layout can show on a dense screen.

| Format | Use | Note |
|---|---|---|
| AVIF | First choice for photographs | Usually smallest |
| WebP | Second | MDN gives lossy WebP as 25 to 35% smaller than JPEG at similar quality |
| JPEG | Fallback | Works everywhere |
| PNG or WebP lossless | Sharp edges, transparency | Large for photographs |
| SVG | Logos, diagrams | Not for photographs |

A small script with [Pillow](https://python-pillow.org) makes the set. It also applies the phone's rotation and drops the other metadata, which can include where the picture was taken.

```python
from pathlib import Path
from PIL import Image, ImageCms, ImageOps
import io

WIDTHS = (480, 800, 1200, 1600, 2400)

def export(src: Path, out: Path) -> list[Path]:
    out.mkdir(parents=True, exist_ok=True)
    with Image.open(src) as raw:
        im = ImageOps.exif_transpose(raw)
        profile = im.info.get("icc_profile")
        if profile:  # convert wide-gamut phone colour to sRGB, do not just discard it
            im = ImageCms.profileToProfile(
                im, ImageCms.ImageCmsProfile(io.BytesIO(profile)),
                ImageCms.createProfile("sRGB"), outputMode="RGB")
        else:
            im = im.convert("RGB")
    im.info.clear()
    made = []
    for w in [w for w in WIDTHS if w < im.width] + [min(im.width, max(WIDTHS))]:
        small = im.resize((w, round(im.height * w / im.width)), Image.Resampling.LANCZOS)
        for ext, quality in (("avif", 55), ("webp", 78), ("jpg", 80)):
            path = out / f"{src.stem}-{w}.{ext}"
            small.save(path, quality=quality)
            made.append(path)
    return made
```

And its test, with pytest:

```python
def test_export(tmp_path):
    src = tmp_path / "jug.jpg"
    exif = Image.Exif()
    exif[274] = 6          # stored sideways
    exif[272] = "PhoneX"   # camera model, must not survive
    Image.new("RGB", (1500, 1000), "brown").save(src, exif=exif)
    made = export(src, tmp_path / "out")
    assert {p.name for p in made} >= {"jug-480.avif", "jug-800.webp", "jug-1000.jpg"}
    assert not any("1200" in p.name for p in made)       # never enlarged
    with Image.open(tmp_path / "out" / "jug-800.jpg") as im:
        assert im.size == (800, 1200)                    # turned upright
        assert not im.getexif()                          # metadata gone
```

The quality numbers are starting points. Look at the results at full size, especially dark gradients, and adjust.

### Markup

`srcset` lists files and their widths. `sizes` says how wide the picture will be on the page. `<picture>` chooses a format, or a different crop for phones, which MDN calls **art direction**.

```html
<style> .shot img { display: block; width: 100%; height: auto; } </style>
<picture class="shot">
  <source media="(max-width: 40rem)" type="image/avif" srcset="jug-tall-800.avif" width="800" height="1000">
  <source media="(max-width: 40rem)" srcset="jug-tall-800.jpg" width="800" height="1000">
  <source type="image/avif" srcset="jug-800.avif 800w, jug-1200.avif 1200w" sizes="(min-width: 60rem) 50vw, 100vw">
  <source type="image/webp" srcset="jug-800.webp 800w, jug-1200.webp 1200w" sizes="(min-width: 60rem) 50vw, 100vw">
  <img src="jug-1200.jpg" srcset="jug-800.jpg 800w, jug-1200.jpg 1200w" sizes="(min-width: 60rem) 50vw, 100vw"
       width="1200" height="800" fetchpriority="high" alt="Brown stoneware jug with a wide spout">
</picture>
```

For images below the first screen, use `loading="lazy"` and leave out `fetchpriority`. [Chapter 8](08-responsive-and-performance.md) covers speed and budgets.

### Focal point

When CSS crops a picture with `object-fit: cover`, `object-position` says what to keep. Record a **focal point** for each picture, as two percentages, and use it:

```html
<style> .card img { width: 100%; aspect-ratio: 1; object-fit: cover; object-position: var(--focus, 50% 50%); } </style>
<div class="card" style="max-width: 18rem">
  <img src="jug-1200.jpg" width="1200" height="800" alt="" style="--focus: 72% 35%">
</div>
```

This example has `alt=""` because it assumes the card's heading already names the product.

### Alt text

Alt text replaces the picture for someone who cannot see it. The W3C's [decision tree](https://www.w3.org/WAI/tutorials/images/decision-tree/) comes down to asking what the picture is doing.

| The picture | Alt text |
|---|---|
| Adds meaning | A short description of that meaning |
| Is a link or button | Where it goes or what it does |
| Is decoration, or repeats nearby text | `alt=""` |
| Is a chart or complex figure | A short name, with the information in the page |

Never leave the attribute out. Do not start with "image of". "Brown stoneware jug with a wide spout" helps. "IMG_4471" and "beautiful handcrafted artisan jug" do not.

## Worked example: the pottery, directed

*The pottery is fictional.*

**The job.** Show that each jug is made by hand and is big enough for a family table.

| Shot | Picture | Shape | Words near it |
|---|---|---|---|
| Hero | One jug on the pottery's ash bench, window at nine o'clock, white card at three | Landscape, space left. Portrait crop for phones | "Holds 1.5 litres" (sample figure) |
| Macro | The spout, showing speckle and thumb mark | Square | How the spout is pulled |
| In use | A hand pouring water at a table | Portrait | Weight when full |
| From above | Clay, tools and a drying jug | Landscape | The stages |
| Dramatic crop | The belly and its one broad reflection | Very wide | None |

**Decisions.** Same window and time of day for all. Grey linen or the bench only. Accent colour taken from the unglazed foot. Five pictures replace twenty.

**What is still weak.** Window light changes with weather, so the set must be shot in one session. A new colour of glaze next year will have to match it: write down where the bench, window and camera stood.

## Mistakes that look like stock

| You see | Why it reads as stock | Fix |
|---|---|---|
| Smiling team around one laptop | No one there is anyone | Named people doing their actual work |
| Handshake, lightbulb, chess piece | A symbol instead of a subject | Show the thing or the task |
| Pictures with different light and colour | Gathered, not made | One direction, one grade |
| Device mock-up floating on a gradient | The product is smaller than the decoration | Show the screen large |
| Everything sharp, evenly lit, centred | No decision was taken | Choose a light and a crop |
| Picture could move to a rival's site unnoticed | It says nothing of this business | Put something only they have in it |
| Cut-out with no shadow | It floats | Add the contact shadow, or keep the original |
| Heavy blur or filter | Hiding the picture | Choose a better one |

## Check before you publish

- [ ] Each picture has a job you can say in a sentence.
- [ ] One light direction and colour treatment across the set.
- [ ] Looked at on a phone: the subject survives the crop.
- [ ] Text over pictures reaches 4.5:1 at the lightest point.
- [ ] `width` and `height` set, main image not lazy, sizes measured.
- [ ] Location and other metadata removed.
- [ ] Alt text read aloud in order with the page.
- [ ] Rights and consent are written down.
- [ ] Nothing shown that the customer will not get.

## Exercises

1. A candle photographed with flash looks flat and the flame has vanished. Give two changes.
2. A client's perfume bottle looks fat and its cap huge. What happened?
3. A hero image has a face on the right. On phones the face is cut off. Name two fixes.
4. Write alt text: a photograph of a baker scoring loaves, inside a link to the bread classes page, with no other text in the link.
5. A café asks for generated pictures of happy customers. What do you say?

**Answers**

1. Turn the flash off and use side light from a window in a darkened room, then lower the exposure so the flame keeps its colour.
2. The camera was too close and above. Step back, use a longer lens and drop to the bottle's height.
3. Set `object-position` towards the right, or supply a separate portrait crop with `<picture>`.
4. It is a link, so say where it goes: "Bread classes". Add the scene only if it matters: "Bread classes: a baker scoring loaves".
5. That invented customers mislead. Offer pictures of the real room, the food and hands at work, and real customers who agree.

## Sources

Read on 26 December 2026, from the projects' own repositories:

- MDN, [responsive images](https://github.com/mdn/content/blob/main/files/en-us/web/html/guides/responsive_images/index.md) and [image file types](https://github.com/mdn/content/blob/main/files/en-us/web/media/guides/formats/image_types/index.md).
- W3C WAI, [alt decision tree](https://github.com/w3c/wai-tutorials/blob/main/content/images/decision-tree.md) and [decorative images](https://github.com/w3c/wai-tutorials/blob/main/content/images/decorative.md).

The advice on light, lenses, angles, crops, shot lists and briefs is established studio practice as we apply it. It is not drawn from a cited study. The two renders show the light and distance effects directly. We found no source we could open on how much pictures affect sales, so we give no figure. Legal points about rights and consent are prompts to check, not legal advice.
