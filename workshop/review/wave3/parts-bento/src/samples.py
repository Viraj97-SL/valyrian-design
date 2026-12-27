import os
ROOT=os.path.abspath(os.path.join(os.path.dirname(__file__),'../../../../..'))
A=ROOT+'/plugins/valyrian-design/skills/design-pieces/assets'
def page(pid,title,bg,label,cells,extra=''):
    open(f'{A}/{pid}/index.html','w').write(f'''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>{title}</title>
<style>
html,body{{margin:0;background:{bg};min-height:100%}}
main{{min-height:100vh;min-height:100dvh;display:grid;align-content:center}}
#stage{{max-width:1600px;width:100%;margin:0 auto}}
</style>
</head>
<body>
<main><div id="stage" data-piece></div></main>
<script type="module">
import {{ mount }} from './{pid}.js';
const stage = document.getElementById('stage');
// Sample words and figures. Replace them with your own.
const cells = {cells};
stage.piece = mount(stage, {{ label: '{label}', cells, stage: '{bg}'{extra} }});
</script>
</body>
</html>
''')
page('type-case','Type case','#c9a86e','What we do (sample)','''[
  { id: 'press', weight: 4, heading: 'Letterpress printing', text: 'Cards, posters and short runs, pulled by hand on cotton stock.', picture: 'sorts', href: '#press' },
  { id: 'foil', weight: 2, heading: 'Foil blocking', text: 'Gold, copper or clear.', picture: 'brayer', action: true },
  { id: 'days', weight: 2, number: '7', heading: 'working days', text: 'Sample turnaround for cards.', picture: 'figures' },
  { id: 'binding', weight: 1, heading: 'Binding', text: 'Sewn or wired.', picture: 'rules' },
  { id: 'proofs', weight: 1, heading: 'Proofs', text: 'Before we print.', picture: 'tin' },
  { id: 'design', weight: 3, heading: 'Design help', text: 'Bring a sketch. We set it in type with you.', picture: 'stick', href: '#design' },
  { id: 'visit', weight: 2, heading: 'Visit the shop', text: 'Open afternoons. Book a press to try.', picture: 'quoins', action: true },
]''')
page('chocolate-tray','Chocolate tray','#93a8b1','The range (sample)','''[
  { id: 'house', weight: 4, heading: 'The house box', text: 'Twenty four pieces, chosen the morning they leave us.', picture: 'bar', href: '#house' },
  { id: 'ganache', weight: 3, heading: 'Dark ganache', text: 'Single origin, piped by hand.', picture: 'ganache', action: true },
  { id: 'praline', weight: 2, heading: 'Praline', text: 'Hazelnut and gold leaf.', picture: 'praline', action: true },
  { id: 'shell', weight: 2, heading: 'White shell', text: 'Lemon and vanilla.', picture: 'shell', action: true },
  { id: 'truffle', weight: 1, heading: 'Truffle', text: 'Rolled in cocoa.', picture: 'truffle', action: true },
  { id: 'cup', weight: 2, heading: 'Nut cup', text: 'Roast and crisp.', picture: 'cup', action: true },
]''', ", finish: new URLSearchParams(location.search).get('finish') || 'foil'")
page('milled-aluminium','Milled aluminium','#d9d6cf','Product (sample)','''[
  { id: 'timeline', weight: 4, heading: 'One place for every release', text: 'Plan, review and ship from a single timeline your whole team can read.', href: '#timeline',
    instrument: { type: 'chart', label: 'Sample releases a week', data: [3, 5, 4, 7, 6, 9, 8, 12] } },
  { id: 'rollout', weight: 2, heading: 'Gradual rollout', text: 'Turn the dial to choose who gets it.', instrument: { type: 'dial', label: 'Rollout share', value: .35, onChange() {} } },
  { id: 'keys', weight: 2, heading: 'Passkeys', text: 'Require them for everyone.', instrument: { type: 'switch', label: 'Require passkeys', value: 1, onChange() {} } },
  { id: 'audit', weight: 1, heading: 'Audit log', text: 'Who did what, when.', href: '#audit' },
  { id: 'regions', weight: 3, heading: 'Works with your repository', text: 'Branches and checks sit beside their task.', instrument: { type: 'list', label: 'Sample checks', items: ['main  ·  build passed', 'fix/login  ·  in review', 'docs  ·  ready to merge'] } },
  { id: 'uptime', weight: 2, heading: 'Seats in use', text: 'Sample: six of eight.', metal: 'graphite', instrument: { type: 'pegs', label: 'Seats in use', count: 8, value: .75, format: v => `${Math.round(v * 8)} of 8` } },
  { id: 'start', weight: 2, heading: 'Start free', text: 'No card needed.', metal: 'amber', href: '#start', instrument: { type: 'button' } },
]''')
page('leaded-glass','Leaded glass','#b9ad9b','The workshop (sample)','''[
  { id: 'restore', weight: 4, heading: 'Restoration', text: 'Church, house and shop windows, taken down, releaded and refitted.', href: '#restore' },
  { id: 'new', weight: 2, heading: 'New commissions', text: 'Drawn for your opening and your light.', href: '#new' },
  { id: 'repair', weight: 1, heading: 'Repairs', text: 'Cracked panes matched.' },
  { id: 'classes', weight: 3, heading: 'Weekend classes', text: 'Cut, lead and solder a small panel of your own.', action: true },
  { id: 'places', weight: 2, number: '12', heading: 'places a term', text: 'Sample figure.' },
  { id: 'visit', weight: 1, heading: 'Visit', text: 'By appointment.', href: '#visit' },
  { id: 'paint', weight: 2, heading: 'Painted glass', text: 'Kiln fired detail and lettering.' },
]''')
