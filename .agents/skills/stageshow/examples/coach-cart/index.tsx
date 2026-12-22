import { Stage, Phone, Icon, Bar, type Act } from '../../kit'
import bag from './bag.png'
import navTab from './nav-tab.svg'
import navCoach from './nav-coach.svg'
import navOutlet from './nav-outlet.svg'
import './coach-cart.css'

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

const W = 446
const H = 821
const PHONE = 340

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
                    <div className="cc-nav">
                      <img className="cc-nav__tab" src={navTab} alt="" />
                      <img className="cc-nav__coach" src={navCoach} alt="" />
                      <img className="cc-nav__outlet" src={navOutlet} alt="" />
                    </div>
                    <div className="cc-title"><span>My Bag (2): $614.00</span></div>

                    <div className="cc-item">
                      <img className="cc-item__photo" src={bag} alt="" />
                      <div className="cc-item__body">
                        <Bar w={168} h={10} r={4} tone={4} />
                        <Bar w={92} h={7} r={3} tone={2} />
                        <div className="cc-item__mid">
                          <span className="cc-qty" />
                          <Bar w={62} h={10} r={4} tone={4} />
                        </div>
                        <div className="cc-item__links">
                          <Bar w={96} h={8} r={4} tone={3} />
                          <Bar w={40} h={8} r={4} tone={3} />
                        </div>
                      </div>
                    </div>

                    <div className="cc-promo">
                      <div className="cc-field">
                        <Bar w={132} h={8} r={4} tone={2} />
                        <span className="cc-field__apply"><Bar w={56} h={8} r={4} style={{ background: 'rgb(255 255 255 / 0.55)' }} /></span>
                      </div>
                      <div className="cc-promo__more">
                        <Bar w={176} h={9} r={4} tone={3} />
                        <Icon name="chevron-right" size={16} stroke={2} />
                      </div>
                    </div>

                    <div className="cc-summary">
                      <div className="cc-summary__title">Order Summary</div>
                      <div className="cc-summary__row">
                        <span>Subtotal</span>
                        <span>$614.00</span>
                      </div>
                      <div className="cc-summary__row">
                        <span>Standard Shipping</span>
                        <span>FREE</span>
                      </div>
                      <div className="cc-summary__row">
                        <Bar w={112} h={9} r={4} tone={2} />
                        <Bar w={58} h={9} r={4} tone={2} />
                      </div>
                      <div className="cc-summary__row">
                        <Bar w={84} h={9} r={4} tone={2} />
                        <Bar w={46} h={9} r={4} tone={2} />
                      </div>
                      <div className="cc-summary__row cc-summary__total">
                        <Bar w={64} h={11} r={4} tone={4} />
                        <Bar w={72} h={11} r={4} tone={4} />
                      </div>
                    </div>
                  </div>
                </div>

                {/* The sticky panel: pinned to the screen's foot over the page */}
                <div className="cc-panel" data-target="panel">
                  <div className="cc-pay">
                    <span className="cc-pay__btn cc-pay__btn--paypal">PayPal</span>
                    <span className="cc-pay__btn cc-pay__btn--apple">Apple Pay</span>
                    <span className="cc-pay__btn cc-pay__btn--amazon">Amazon Pay</span>
                    <span className="cc-pay__btn cc-pay__btn--shop">Shop Pay</span>
                  </div>
                  <div className="cc-panel__note">Pay in installments over time</div>
                  <div className="cc-pay cc-pay--split">
                    <span className="cc-pay__btn cc-pay__btn--klarna">Klarna</span>
                    <span className="cc-pay__btn cc-pay__btn--afterpay">Afterpay</span>
                  </div>
                  <div className="cc-or">
                    <span>OR</span>
                  </div>
                  <span className="cc-proceed">PROCEED TO CHECKOUT</span>
                  <div className="cc-panel__guide" />
                </div>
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
