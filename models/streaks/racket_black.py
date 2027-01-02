# Nordicdots Model 99 G2, black gloss: the racket in its other color.
import os, runpy
runpy.run_path(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'racket.py'), init_globals=dict(IS_BLACK=True), run_name='__main__')
