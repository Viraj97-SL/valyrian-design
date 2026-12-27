import os,sys; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import lib
from lib import *
OUT=sys.argv[sys.argv.index('--out')+1]
WHAT=sys.argv[sys.argv.index('--what')+1]
def go(name): render2(f'{OUT}/{name}.png')
