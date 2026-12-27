import json,os
A='/home/user/valyrian-design/plugins/valyrian-design/skills/design-pieces/assets'
def tsx(id,name,props,doc,events,label):
    types=''.join(f'  /** {d} */\n  {k}?: {t};\n' for k,t,d in props)
    listen='\n'.join(f"    el.addEventListener('{id}:{e}', say);" for e in events)
    unlisten=' '.join(f"el.removeEventListener('{id}:{e}', say);" for e in events)
    cb=[k for k,t,_ in props if '=>' in t]
    words=[k for k,t,_ in props if '=>' not in t]
    fwd=''.join(f"      {k}: call.current.{k} && ((...a: unknown[]) => (call.current.{k} as (...x: unknown[]) => unknown)?.(...a)),\n" for k in cb)
    ev='|'.join(f"'{e}'" for e in events)
    open(f'{A}/{id}/{id}.tsx','w').write(f"""'use client';
import {{ useEffect, useRef, type CSSProperties }} from 'react';
// @ts-ignore plain ES module, no types needed
import {{ mount }} from './{id}.js';

export type {name}Props = {{
{types}  onEvent?: (name: {ev}) => void;
  className?: string; style?: CSSProperties;
}};

/** {doc} Fills the box it is given; the default height is 480px. */
export function {name}({{ onEvent, className, style, {', '.join(cb+words)} }}: {name}Props) {{
  const box = useRef<HTMLDivElement>(null), api = useRef<{{ update(o: object): void; destroy(): void }} | null>(null);
  // callbacks change on every render, so the piece calls whatever is newest
  const call = useRef({{ onEvent{''.join(', '+k for k in cb)} }}); call.current = {{ onEvent{''.join(', '+k for k in cb)} }};
  const given = JSON.parse(JSON.stringify({{ {', '.join(words)} }})) as object, key = JSON.stringify(given);
  useEffect(() => {{
    const el = box.current!, say = (e: Event) => call.current.onEvent?.(e.type.split(':')[1] as never);
{listen}
    api.current = mount(el, {{ ...given,
{fwd}    }});
    return () => {{ {unlisten} api.current?.destroy(); api.current = null; }};
  }}, [{', '.join('!!'+k for k in cb)}]);
  useEffect(() => {{ api.current?.update(JSON.parse(key)); }}, [key]);
  return <div ref={{box}} className={{className}} style={{{{ height: 480, ...style }}}} />;
}}
""")
W=[('label','string','The words on the piece. Also its accessible name.'),('busyLabel','string','While your action runs.'),('doneLabel','string','After it succeeds.'),('failedLabel','string','If it rejects.')]
tsx('rope-clasp','RopeClasp',W+[('action','() => unknown','Sends the request; return a promise. Without it nothing is claimed to be sent.')],'A velvet rope you unhook to ask for an invitation.',['unhook','hook','done','fail'],'')
tsx('carabiner','Carabiner',W+[('action','(inPack: boolean) => unknown','Saves the change; return a promise. If it rejects the item comes back out.')],'Add to pack: the gate opens, the item drops in, the gate snaps shut.',['add','remove','snap','done','fail'],'')
tsx('dough-button','DoughButton',W+[('action','() => unknown','Places the order; return a promise.')],'A boule that takes a fingerprint and slowly gives it back.',['press','done','fail'],'')
tsx('carbon-copy','CarbonCopy',[('code','string','What goes to the clipboard.'),('hint','string','The small line above it.'),('label','string','On the button.'),('doneLabel','string','After copying.'),('failedLabel','string','If the browser refuses; the code is then selected.'),('sound','boolean','The paper sound. On by default.')],'Copy a code; its carbon duplicate slides out.',['copy','fail'],'')

def meta(id,title,job,what,touch,tech,tags,files,extra,prompt):
    size=sum(os.path.getsize(f'{A}/{id}/{f}') for f in files if os.path.exists(f'{A}/{id}/{f}'))//1000
    json.dump({'id':id,'title':title,'category':'Button','job':job,'what':what,'touch':touch,'tech':tech,'tags':tags,'files':files,'size_kb':size,**extra,'prompt':prompt},open(f'{A}/{id}/piece.json','w'),indent=2,ensure_ascii=False)
COMMON=' Fill any box: keep the 1200 by 900 picture whole in the middle and carry its ground round it with a second, wider render of the same scene, the first feathered into it, so no edge shows. Put the words in live HTML, mapped on to the rendered surface with a CSS matrix3d from its four corners, and shrink then wrap them so long and German words fit. Use a real button with a visible focus outline and a polite status line. Run one animation loop only while something moves, stop it off screen and in a hidden tab, cap the pixel ratio at 2, and under prefers-reduced-motion jump to the end state. Accept an action callback that may return a promise: show busy, then done, or failed if it rejects, and never claim to have sent anything without it.'
meta('rope-clasp','Rope clasp','Ask for an invitation or join a list','A green velvet rope on brass rings against warm limewash. Unhook it and the heavy end swings down, and the engraved plate answers.','Click the rope or the plate, or drag the hook down and let go. Enter and Space work too.','Cycles renders: one still and twelve frames of the fall on a 2D canvas, a weighted spring, live HTML on the brass',['button','invitation','members','velvet','brass','rope','call to action'],['player.js','rope-clasp.js','base.webp','wide.webp','frames.webp','ebgaramond.woff2','ebgaramond-OFL.txt'],{},
 'Build an invitation button as a velvet rope on a wall, from photoreal renders. Render in Blender: a warm limewash plaster wall, two brass wall rosettes each with one ring, a thick dark green velvet rope with real tufted pile, turned brass end caps, and one heavy brass snap hook with a swivel and a visible sprung latch passing through the right ring. A brushed brass plate with two screws sits above. One warm softbox from the upper left, a cool fill from the right. Render a still of the empty wall and fittings as they look hooked, then twelve frames in which the hook leaves the ring, lifts a little and falls until the rope hangs from the left ring. Crop the frames to the region that changes and fade their edges. Draw them on a 2D canvas, blending neighbouring frames, driven by an under damped spring (stiffness 55, damping 8.5) so the heavy end swings once past. A click unhooks; dragging the hook follows the pointer and commits past a third of the way.'+COMMON)
meta('carabiner','Carabiner','Add to a pack, basket or list','An anodised carabiner on ripstop. Press and the item’s webbing loop pushes the gate open, slides to the bottom, and the gate snaps shut behind it.','Press the label or the carabiner. Press again to take the item out.','Cycles renders: the loop and the gate as separate layers moved continuously on a 2D canvas, a hand timed snap, live HTML on a sewn label',['button','add to basket','outdoor','carabiner','metal','fabric'],['player.js','carabiner.js','base.webp','wide.webp','gate.webp','loop.webp','loop-on.webp','figtree.woff2','figtree-OFL.txt'],{},
 'Build an add to pack button as a carabiner on a rucksack, from photoreal renders. Render in Blender, seen from above: blue green coated ripstop, a black webbing keeper with gold stitching, a forged carabiner in orange anodised aluminium, and a solid silver gate hinged on a rivet inside the body, with a knurled sleeve, that opens inward. Render the body and label as the still; then, each alone on a transparent film with the fabric as a shadow catcher, the gate, a closed tan webbing loop with a box stitched join, and the same loop seated round the bar with the carabiner as a holdout. Keep each shadow near its object. On a 2D canvas turn the gate sprite about the rivet and carry the loop along a smooth curve: it appears at the lower right, pushes the gate to thirty degrees, passes in and settles as the gate shuts with one small rebound of four degrees. Time the steps by hand, about 70 ms while arriving and 34 ms for the shut, so the snap is felt. Emit an event at the moment it shuts. Pressing again plays it backwards.'+COMMON)
meta('dough-button','Dough button','Order from a bakery or book a bake','A floured boule rests on a linen couche. Press and your finger leaves a dimple that creeps back, as proofed dough does.','Press and hold, then let go and watch it recover. Enter or Space pokes it.','Cycles renders with subsurface dough: one still and eight depths on a 2D canvas, a slow spring, live HTML on a kraft slip',['button','order','bakery','food','dough','linen','press and hold'],['player.js','dough-button.js','base.webp','wide.webp','frames.webp','fraunces.woff2','fraunces-OFL.txt'],{},
 'Build a bakery order button as proofed dough, from photoreal renders. Render in Blender: a round boule, subsurface cream dough with a tight fine skin, a few small gas blisters and a soft uneven dusting of flour, never white dots. It rests on a floured linen couche whose two pleats rise at the sides. Warm light low from the left. A kraft slip in front carries the words. Render eight depths of one finger dimple towards the front right, up to about a third of the radius, with a slight raised rim and a few creases. Draw them on a 2D canvas, blending neighbours. While held the depth springs in quickly (stiffness 420, damping 34); on release it creeps back (stiffness 9, damping 6.5) with almost no bounce. A click also places the order.'+COMMON)
meta('carbon-copy','Carbon copy','Copy a code or a short text','A slip clipped over a sheet of carbon paper. Copy the code and its blue duplicate slides out underneath, with the rustle of its own movement.','Press Copy code. Turn sound off with an option.','Three rendered layers with alpha on a 2D canvas, the duplicate on a spring, WebAudio noise shaped by its speed, clipboard with a fallback, live HTML',['button','copy','code','clipboard','voucher','paper','sound'],['player.js','carbon-copy.js','desk.webp','wide.webp','copy.webp','stack.webp','spacemono.woff2','spacemono-OFL.txt','figtree.woff2','figtree-OFL.txt'],{},
 'Build a copy button as a carbon duplicate, from photoreal renders. Render in Blender, seen from above, a sage linoleum desk with a red pencil; then, each on a transparent film with the desk as a shadow catcher, a cream duplicate slip, and a stack of glossy creased blue carbon paper under a white perforated slip held by a brass clip. Composite the three layers on a 2D canvas with the duplicate between, tucked up under the carbon. Live HTML: a small hint, the code large in a monospaced face, and a stamped Copy code button; the same code in carbon blue rides on the duplicate. On press write to the clipboard with navigator.clipboard, fall back to a hidden textarea and execCommand, and if both fail say so, select the code and do not slide. When it works, slide the duplicate out on a spring (stiffness 70, damping 14) and make a paper sound from filtered noise whose loudness and pitch follow the speed of the sheet.'+COMMON)
