# How the cat moves

The cat in the tear is not animated by hand, and no animation was taken from another model. `cat-body.js` works out every
picture anew from what is known about how cats move, and `cat-mind.js` decides what she does. This is what was looked up,
and where it is in the code.

| What cats do | In the code |
| --- | --- |
| A walk is about 0.7 m/s, and a paw is down for 63% of a stride. A trot is 1.6 m/s and 43%, a gallop 7.3 m/s and 22% [1]. | `STRIDES`, `STANDS` |
| In a walk the paws come down one by one: hind, front, hind, front, a quarter of a stride apart. In a trot they go in pairs across the body [1, 2]. | `body.pairs` |
| In a gallop the swing of a leg always takes about 200 ms, and the front paws land about a quarter of a stride apart [3]. The hind paws land nearly together. | `GALLOP`, `swings` |
| The back is roundest just before the hind paws land, and straight when they push off. The chest is up while the hips are down [2]. | `strides()` |
| A leg has three parts that fold like a Z. The first and the last stay about parallel: thigh and foot, shoulder blade and forearm. The shoulder blade does much of the swing [4]. | `fold()` |
| A paw that is down stays where it is. The body moves over it. | `leg.down`, `leg.toeAt` |
| The head stays level while the body goes up and down. Eyes go first, and the head follows when they can't go any further [5]. | `aim()`, `pose()` |
| What is behind it, it looks at over one shoulder, and for what is under its chin it only looks down. | `aim()` |
| At a low speed, animals on four legs turn by bending their body [9]. The head goes first, the front paws walk around the hind ones, and the hips come last. A paw is put down where the body will be over it. Its tail goes up meanwhile, or it would be hidden behind the body. | `turn()`, `bent()` |
| When it stalks it is low, puts its paws down evenly, and has three of them on the floor most of the time [6]. | `HELD.stalk`, `HELD.crouch` |
| A jump begins with a crouch. The push takes about 150 ms, from folded to stretched [7]. Then it flies: nothing but gravity moves it. | `pounce()`, `fly()` |
| It lands on its front paws, which give way, and its hind paws land behind them. | `alight()` |
| To jump up on something it steps under itself with its hind paws, looks at where it is going to be, rears up, and pushes off. Its front paws come down first, while its back is still stretched. Then the back bends, and the hind paws land close behind them [10, 11]. | `climb()`, `jump()` |
| To come down it goes to the edge, looks for where it can land, and lets its front paws go first. When what it is up on goes away, it falls with its legs under it. | `climb()`, `slip()` |
| To reach for something it lifts its paw with the elbow, and strikes from the shoulder. The wrist opens at the end [8]. | `tap()` |
| When something frightens it, its back goes round, and the fur on its back and its tail stands up. Then it runs. | `fright()` |
| Before it lies down on something soft it kneads that with its front paws, one after the other. When it gets up again it stretches: its front paws far ahead, its chest low and its hips up. | `knead()`, `lie()`, `stretch()` |
| What is soft, and could hide something, it jumps on, and digs in it. What is new it smells at first. | `dig()`, `sniff()` |
| It walks over what is low. A paw goes up high enough for what is on its way before it gets there, its hips and its chest rise with the paws below them, and it goes slower. Around the rest it finds a way. | `clears()`, `rise()`, `climbs()`, `cat-ways.js` |

The walk, the trot and the gallop were laid next to Muybridge's pictures of a cat from 1887 [2], one by one.

1. Goslow and others: The cat step cycle: Hind limb joint angles and muscle lengths during unrestrained locomotion (1973). https://onlinelibrary.wiley.com/doi/10.1002/jmor.1051410102
2. Eadweard Muybridge: Animal Locomotion, plate 717, Cat; trotting; changing to a gallop (1887, public domain). https://commons.wikimedia.org/wiki/File:Cat_trotting,_changing_to_a_gallop_(rbm-QP301M8-1887-717).jpg
3. Kinematics of treadmill galloping by cats: II. Steady-state coordination under positive reinforcement control. https://www.sciencedirect.com/science/article/abs/pii/S0091677377922957
4. The tri-segmented limbs of therian mammals: kinematics, dynamics, and self-stabilization, a review. https://ouci.dntb.gov.ua/en/works/96zJqEo9/
5. Head movement during walking in the cat (2016). https://pmc.ncbi.nlm.nih.gov/articles/PMC4986613 and Gaze shifts and fixations dominate gaze behavior of walking cats (2014). https://pmc.ncbi.nlm.nih.gov/articles/PMC4169884
6. Whole Body Mechanics of Stealthy Walking in Cats (2008). https://journals.plos.org/plosone/article?id=10.1371%2Fjournal.pone.0003808
7. Hindlimb muscular activity, kinetics and kinematics of cats jumping to their maximum achievable heights. https://ncbi.nlm.nih.gov/pubmed/7241037
8. Kinematic analysis of reaching in the cat. https://experts.umn.edu/en/publications/kinematic-analysis-of-reaching-in-the-cat/
9. Speed-Dependent Turning Strategies in Quadrupedal Locomotion: Insights from Computational Modeling (2026, on mice). https://www.ncbi.nlm.nih.gov/pmc/articles/PMC12871115/
10. Kinetic analysis of felines landing from different heights. https://peerj.com/articles/8007 (only its summary was read)
11. Contributions of Limb Joints to Energy Absorption during Landing in Cats. https://www.ncbi.nlm.nih.gov/pmc/articles/PMC6721424/ (only its summary was read)
