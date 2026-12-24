import { Stage, Phone, Bar, type Act } from '../../kit'
import { OldPage, OldPanel, W, H, PHONE } from '../coach-cart/screen'
import bag from '../coach-saved-new/bag.jpg'
import charm from '../coach-saved-new/charm.jpg'
import sneaker from '../coach-saved-new/sneaker.jpg'
import tote from '../coach-saved-new/tote.jpg'
import './coach-saved-old.css'

// The old cart, for "Saved items get their own tab": saved items sat under
// the order summary, where few customers saw them. Same page and framing as
// coach-cart, with the saved items after the summary.
//
// Story, one search: nothing on the first screen says items were saved. A
// finger swipes past the promo code and again past the whole order summary,
// and only then do they come up over the sticky panel, where they are marked.
// Two swipes take the page back, so the loop ends on its opening frame.
//
// Real strings: those of coach-cart, and the saved items' heading.
// Assumption: no capture of the old section exists. Cong confirmed where it
// sat; its row of photos is a simplified stand-in.

type S = { y: number; mark: boolean }

const START: S = { y: 0, mark: false }
const REST = { x: 260, y: 470 }

const script = async (a: Act<S>) => {
  const view = a.rect('view')
  const page = a.rect('page')
  if (!view || !page) return
  const pt = view.width / 402
  const max = Math.max(0, page.height - view.height) / pt
  const half = max / 2
  const low = { x: view.x + view.width * 0.64, y: REST.y }
  const high = { x: low.x, y: low.y - half * pt }
  const swipe = async (from: number, to: number) => {
    const up = to > from
    await a.move(up ? low : high, { duration: 260 })
    await a.drag(up ? high : low, (at, start) => a.put({ y: Math.min(max, Math.max(0, from + (start.y - at.y) / pt)) }), { duration: 700 })
    a.put({ y: to })
  }
  await a.wait(900)
  a.mark('search')
  await swipe(0, half)
  await swipe(half, max)
  a.put({ mark: true })
  await a.wait(2300)
  a.mark('back')
  a.put({ mark: false })
  await swipe(max, half)
  await swipe(half, 0)
  await a.move(REST, { duration: 200 })
  await a.wait(600)
}

export default function CoachSavedOld() {
  return (
    <Stage<S> width={W} height={H} initial={START} poster={START} script={script} cursor={{ at: REST, style: 'touch' }} unframed className="cc so">
      {(s) => (
        <Phone width={PHONE} className="cc-phone">
          <div className="cc-screen">
            <div className="cc-view" data-target="view" style={{ ['--cc-fade' as string]: `${Math.min(s.y, 18)}px` }}>
              <div className="cc-page" data-target="page" style={{ transform: `translateY(${-s.y}px)` }}>
                <OldPage>
                  <div className="so-saved" data-mark={s.mark || undefined}>
                    <div className="cc-summary__title">Saved For Later (4)</div>
                    <div className="so-saved__row">
                      {[bag, charm, sneaker, tote].map((src, i) => (
                        <div className="so-saved__item" key={src}>
                          <img src={src} alt="" />
                          <Bar w={[74, 58, 78, 66][i]} h={8} r={4} tone={3} />
                          <Bar w={[40, 34, 40, 36][i]} h={8} r={4} tone={2} />
                        </div>
                      ))}
                    </div>
                  </div>
                </OldPage>
              </div>
            </div>
            <OldPanel />
          </div>
        </Phone>
      )}
    </Stage>
  )
}
