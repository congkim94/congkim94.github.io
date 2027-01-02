"""What the clothes are: their shape, their cloth, and the ways they fall. In meters: x to the side, y up, z to the front."""
# body: how high, half as wide and half as deep it is there. limb: a sleeve or a leg, from joint to joint, and how thick it is there. The other one is the same.
# open: (y, 1) all above that is open, (y, -1) all below. edge: how fine its net is. comes: how fast it is when it touches the floor, m/s. cloth: how stiff
# it is, and how much air it holds. front: what of that is different while it hangs. grows: how much larger its cloth is than its shape, as that of a padded
# jacket is. hangs: for how many seconds that is worked out.
# falls: how it is turned when it touches the floor (lean, roll), how fast that changes (leans, rolls), degrees and degrees per second, and for how many seconds it
# goes on from there. lies: what is different then. wind: how much the air holds it up. bends and stiffs: how stiff it is once it lies there, or it would want
# to be as round again as it was. leaks and keeps: how soon the air goes out of it, seconds, and how much stays. rests: from when to when it comes to rest, seconds,
# and flat: how much of its height is left then, as the cloth of the simulation stays as thick as its shape.
# solid: what computers get, where it is live cloth (clothes_solid.py). edge: how fine its net is. away: how far its sleeves or legs are turned away from the rest when it is ironed, degrees, and lower: how far under it they are. loft: how far its front and its back are from the middle when it lies there, as how high up that is and how far. rises: how much of it stays of how far what is sewn on stands
# out, where that is more than 6 mm. thick: how thick its cloth is. lies: the ways it lies on the floor: for its left and its right sleeve or leg how far it is turned away from the rest, and bent that way, degrees, and how far all of it is bent.
# looks: its color as it lies there, that of its lining, how many points the page gets of it, and how often its rim is made even.
CLOTHES = dict(
    bomber=dict(box=(.62, -.06, 1.08, .28), edge=.02, comes=2.8, hangs=.7, body=[(-.01,.212,.118),(.0,.212,.118),(.062,.216,.122),(.1,.27,.168),(.25,.288,.185),(.44,.285,.172),(.585,.262,.148),(.675,.212,.118),(.73,.14,.1),(.775,.11,.09),(.9,.1,.085)], ends=(-.012, .79),
        limb=[((.19,.62,-.01),.11),((.31,.47,.0),.106),((.385,.31,.01),.1),((.418,.165,.03),.094),((.43,.1,.04),.07),((.435,.066,.044),.047),((.445,-.01,.05),.045)], collar=True, hold=lambda p: .62 < p[1] < .745 or p[1] < .022 and abs(p[0]) < .3 or abs(p[0]) > .4 and p[1] < .03, open=[(0, -1)],
        cloth=dict(mass=.3, pull=30, push=26, shear=14, bend=50, stiff=250, air=.5, keeps=.3), front=dict(mass=.22, bend=20, stiff=30, grows=.025),
        falls=[(-58,-22,-120,-25,.55), (-60,34,-120,30,.55)], lies=dict(wind=14, bends=14, stiffs=60, keeps=.1, leaks=.3, rests=(.28,.55), flat=.85), solid=dict(edge=.034, away=30, lower=0, loft=[(0,.03),(.12,.042),(.55,.05),(.72,.03),(.8,.02)], rises=.6, thick=.008, lies=[(4,-22,2,-16,3), (10,-42,0,-14,6), (0,-12,8,-44,-5)]), looks=dict(color=(84,66,55), lining=(56,42,35), points=2200, rim=14)),
    pants=dict(box=(.36, -.06, 1.16, .22), edge=.022, comes=4.4, hangs=.4, body=[(.6,.2,.12),(.7,.206,.122),(.78,.203,.124),(.88,.191,.122),(.98,.177,.114),(1.04,.169,.108),(1.14,.167,.106)], ends=(.775, 1.092),
        limb=[((.1,.84,.0),.097),((.109,.735,.002),.096),((.124,.58,.006),.0925),((.136,.42,.008),.0895),((.138,.28,.002),.086),((.131,.14,-.004),.078),((.117,.05,.0),.069),((.112,-.012,.0),.067)], join=.022, hold=lambda p: p[1] > 1.045 or p[1] < .012, open=[(1.078, 1)], cloth=dict(mass=.3, pull=34, push=26, shear=16, bend=2.2, stiff=16, air=.03),
        front=dict(bend=10, stiff=40, air=.12, grows=-.008),
        falls=[(-34,28,-70,40,.9), (-40,-36,-80,-40,.9)], lies=dict(wind=10, rests=(.55,.95), flat=.9), solid=dict(edge=.032, away=10, lower=0, loft=[(0,.005),(1,.008)], rises=1, thick=.0032, lies=[(0,0,0,0,0), (4,-14,-2,5,5), (-2,-5,5,-20,-6)]), looks=dict(color=(88,81,68), lining=(66,62,52), points=1500, rim=3)),
    blazer=dict(box=(.36, -.06, .95, .2), edge=.02, comes=2.6, hangs=.22, square=2.5, body=[(-.01,.222,.118),(.0,.222,.118),(.1,.215,.116),(.2,.207,.113),(.35,.199,.11),(.45,.199,.11),(.56,.207,.113),(.64,.226,.112),(.7,.243,.1),(.735,.2525,.088),(.752,.242,.082),(.765,.205,.078),(.777,.165,.074),(.794,.108,.068),(.815,.082,.064),(.84,.075,.062),(.9,.072,.06)], ends=(-.012, .852),
        limb=[((.185,.685,-.004),.06),((.212,.6,-.035),.054),((.236,.45,-.065),.048),((.25,.3,-.068),.047),((.263,.17,-.066),.046),((.269,.106,-.064),.046)], join=.012, neck=[(-.002,.638),(-.024,.672),(-.046,.7177),(-.0585,.762),(-.064,.815),(-.066,.9),(.068,.9),(.066,.815),(.0625,.762),(.047,.7044),(.018,.653)],
        hold=lambda p: p[1] > .69 or p[1] < .012 or p[2] > .03 and abs(p[0]) < .2 or p[1] < .13 and abs(p[0]) > .225 and p[2] < -.02, open=[(0, -1), (.842, 1)],
        cloth=dict(mass=.4, pull=34, push=30, shear=20, bend=60, stiff=200, air=.14), front=dict(bend=20, stiff=60, air=.1, grows=.004),
        falls=[(-62,-34,-130,-34,.5), (-62,44,-130,36,.5)], lies=dict(wind=20, bends=10, stiffs=30, keeps=0, leaks=.25, rests=(.22,.5), flat=.7), solid=dict(edge=.03, away=36, lower=-.021, loft=[(0,.005),(.3,.007),(.6,.011),(.78,.01)], rises=.35, thick=.0035, lies=[(26,-16,16,-20,0), (38,-30,10,-10,5), (6,-10,36,-30,-5)]), looks=dict(color=(42,42,44), lining=(31,31,31), points=1700, rim=3)),
    shirt=dict(box=(.4, -.06, 1.12, .24), edge=.021, comes=3, hangs=.07, body=[(-.01,.283,.1),(.0,.283,.1),(.25,.27,.102),(.5,.255,.104),(.7,.242,.104),(.82,.236,.098),(.9,.2,.085),(.955,.165,.07),(.985,.12,.062),(1.05,.09,.058)], ends=(-.012, 1.0),
        limb=[((.185,.845,-.01),.062),((.213,.72,-.07),.057),((.25,.52,-.118),.054),((.277,.35,-.122),.052),((.3,.24,-.12),.047),((.306,.2,-.118),.043),((.31,.135,-.116),.043)], hold=lambda p: p[1] > .9 and abs(p[0]) < .26, open=[(0, -1), (.985, 1)],
        cloth=dict(mass=.1, pull=15, push=8, shear=4, bend=.1, stiff=1.2, air=.01),
        falls=[(-44,-20,-90,-30,.9), (-46,32,-90,30,.9)], lies=dict(wind=4, rests=(.6,1.), flat=.9), solid=dict(edge=.029, away=44, lower=-.014, loft=[(0,.004),(.8,.006)], rises=1, thick=.0022, lies=[(2,-12,0,-18,0), (12,-46,0,-16,6), (0,-12,10,-50,-6)]), looks=dict(color=(178,173,162), lining=(128,123,112), points=1900, rim=3)),
)

# The collar of the bomber: wide, and ruffled. It opens like a funnel from the neck to its edge, and stands open in front.
import numpy as np
NECK, RIM = .725, .955
def rim(turn): # how high its edge is there. turn: 0 is in front, and a half at the back
    front = (1+np.cos(turn))/2; return RIM-.1*front**2.2-.05*np.abs(np.sin(turn))**3+.017*np.sin(turn*5+.6)*np.abs(np.sin(turn))**.6
def funnel(x, y, z): # how far it is from it, about, which way it is from its middle, and how far from that, in parts of how wide it is
    turn = np.arctan2(x, z+.025); t = np.clip((y-NECK)/(RIM-NECK), 0, 1.2); wave = 1+t**1.3*.13*np.sin(turn*5+1.1); a, b = (.112+.215*t**.75)*wave, (.092+.115*t**.75)*wave
    out = np.sqrt((x/a)**2+((z+.025)/b)**2); return np.maximum((out-1)*np.minimum(a, b), np.maximum(y-rim(turn), NECK-.03-y)), turn, out
