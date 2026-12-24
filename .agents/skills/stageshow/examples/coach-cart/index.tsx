import { Stage, Phone, type Act } from '../../kit'
import { OldPage, OldPanel, W, H, PHONE } from './screen'

// Coach's existing mobile cart, for Problem #1: the sticky payment panel
// covers about 30% of the screen. The nav bar is Coach's own (the tab and
// both wordmarks are the deck's vectors); the item and the promo row are
// simplified to their shapes, since the story is not about them; the order
// summary stays real because it is what the panel hides. A dimension on the
// phone's right edge measures the panel against the screen.
//
// Story, one gesture and its answer: a finger drags the page up to read the
// order summary, the rows pass under the panel, which never moves, and only
// the top 70% of the screen is left to read them in. The finger drags the
// page back, so the loop ends on its opening frame. The panel, the phone and
// the dimension never move, so the case study shows the moving part as video
// over a still of the rest.
//
// Real strings: the bag title, the summary heading and first rows, and
// everything on the panel. The summary's later rows aren't in the
// screenshot, so they are bars.
// Ground: transparent. The case study's page is the ground in every theme.

// y: how far the page is scrolled, in screen points
type S = { y: number }

const START: S = { y: 0 }
const REST = { x: 260, y: 470 }

const script = async (a: Act<S>) => {
  const view = a.rect('view')
  const page = a.rect('page')
  const panel = a.rect('panel')
  if (!view || !page || !panel) return
  // Stage pixels per screen point, and the page's real scroll range
  const pt = view.width / 402
  const max = Math.max(0, page.height - view.height) / pt
  const x = view.x + view.width * 0.64
  const low = panel.y - 44 * pt
  const high = low - max * pt
  await a.move({ x, y: low })
  await a.wait(900)
  a.mark('read')
  // The page follows the finger exactly, both ways
  await a.drag({ x, y: high }, (at, from) => a.put({ y: Math.min(max, Math.max(0, (from.y - at.y) / pt)) }), { duration: 1000 })
  await a.wait(2600)
  a.mark('back')
  await a.drag({ x, y: low }, (at, from) => a.put({ y: Math.min(max, Math.max(0, max - (at.y - from.y) / pt)) }), { duration: 1000 })
  a.put({ y: 0 })
  // Lifted: the touch cursor shows nothing between touches, so it returns
  // to its resting point unseen and the loop starts where it began
  await a.move(REST)
  await a.wait(1200)
}

export default function CoachCart() {
  return (
    <Stage<S> width={W} height={H} initial={START} poster={START} script={script} cursor={{ at: REST, style: 'touch' }} unframed className="cc">
      {(s, rect) => {
        const panel = rect('panel')
        const phone = rect('phone')
        const ready = panel && phone && panel.height > 0
        const x = ready ? phone.x + phone.width + 18 : 0
        return (
          <>
            <Phone width={PHONE} className="cc-phone" data-target="phone">
              <div className="cc-screen">
                {/* The page scrolls in a view under the status bar; the panel sits over it */}
                <div className="cc-view" data-target="view" style={{ ['--cc-fade' as string]: `${Math.min(s.y, 18)}px` }}>
                  <div className="cc-page" data-target="page" style={{ transform: `translateY(${-s.y}px)` }}>
                    <OldPage />
                  </div>
                </div>

                {/* The sticky panel: pinned to the screen's foot over the page */}
                <OldPanel guide />
              </div>
            </Phone>

            {ready && (
              <div className="cc-dim" style={{ left: x, top: panel.y, height: panel.height }}>
                <span className="cc-dim__lead" style={{ width: x - (phone.x + phone.width) + 2 }} />
                <span className="cc-dim__chip">~30%</span>
              </div>
            )}
          </>
        )
      }}
    </Stage>
  )
}
