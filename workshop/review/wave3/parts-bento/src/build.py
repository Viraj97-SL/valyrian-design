# Assembles the piece folders from the shared sources, the sprites and the library fonts. Usage: python3 build.py <spriteDir>
import shutil, sys, os
ROOT=os.path.abspath(os.path.join(os.path.dirname(__file__),'../../../../..'))
A=ROOT+'/plugins/valyrian-design/skills/design-pieces/assets'; F=ROOT+'/plugins/valyrian-design/skills/design-library/fonts'
SRC=os.path.dirname(os.path.abspath(__file__)); SP=sys.argv[1] if len(sys.argv)>1 else None
PIECES={'type-case':(['wood.js'],['s-a','s-b','t-stick','t-rules','t-brayer','t-tin','t-quoins'],'youngserif'),
 'chocolate-tray':(['wood.js'],['c-bar','c-swirl','c-square','c-oval','c-truffle','c-cup'],'besley'),
 'milled-aluminium':([],[],'geist'),
 'leaded-glass':([],[],'fraunces')}
for pid,(extra,sprites,font) in PIECES.items():
    d=f'{A}/{pid}'; os.makedirs(d,exist_ok=True)
    for f in ['layout.js','bento-core.js','stage-option.js',f'{pid}.js',*extra]: shutil.copy(f'{SRC}/{f}',d)
    for f in [f'{font}.woff2',f'{font}-OFL.txt']: shutil.copy(f'{F}/{f}',d)
    if SP:
        for s in sprites: shutil.copy(f'{SP}/{s}.webp',d)
