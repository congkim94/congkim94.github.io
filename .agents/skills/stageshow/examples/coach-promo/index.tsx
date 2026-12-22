import { Stage, Phone, Icon, Bar, Keyboard, type Act } from '../../kit'
import bag from './bag.png'
import navTab from './nav-tab.svg'
import navCoach from './nav-coach.svg'
import navOutlet from './nav-outlet.svg'
import './coach-promo.css'

// Coach's existing mobile cart, for Problem #2: the promo code field is
// emphasized, which sends shoppers off to look for a code and leads to cart
// abandonment. Same screen and framing as the Problem #1 scene (coach-cart),
// so the two figures read as a pair; here the promo row is the subject and
// keeps its real words, and the rest is simplified.
//
// Story, three beats: the promo row is marked in the case study's red; a
// finger taps the field, the keyboard rises and the caret waits on an empty
// field: the row pulled the shopper in and there is no code to enter. A tap
// on the page closes the keyboard and the mark returns, so the loop ends on
// its opening frame. (Swiping home left an empty wallpaper, and the skill
// allows no invented home-screen icons, so the story stays in the cart.)
//
// Real strings: the bag title, the promo row, the summary heading, and the
// panel. Everything else is bars.
// Ground: transparent. The case study's page is the ground in every theme.

const W = 446
const H = 821
const PHONE = 340

type S = { mark: boolean; focus: boolean }

const START: S = { mark: true, focus: false }
const REST = { x: 250, y: 300 }

const script = async (a: Act<S>) => {
  await a.wait(1100)
  a.mark('tap')
  // The finger goes for the field; the mark gives way to the gesture
  await a.click({ at: 'field', x: 0.3, y: 0.5 })
  a.put({ focus: true, mark: false })
  // Nothing to type: the caret waits on an empty field
  await a.wait(3000)
  a.mark('away')
  // A tap on the page closes the keyboard
  await a.click({ at: 'title', x: 0.5, y: 0.5 })
  a.put({ focus: false })
  await a.wait(700)
  a.put({ mark: true })
  await a.move(REST)
  await a.wait(900)
}

export default function CoachPromo() {
  return (
    <Stage<S> width={W} height={H} initial={START} poster={START} script={script} cursor={{ at: REST, style: 'touch' }} unframed className="cp">
      {(s) => (
        <Phone width={PHONE} className="cp-phone">
          <span className="cp-screen" data-target="screen" />
          <div className="cp-app" data-focus={s.focus || undefined}>
            <div className="cp-nav">
              <img className="cp-nav__tab" src={navTab} alt="" />
              <img className="cp-nav__coach" src={navCoach} alt="" />
              <img className="cp-nav__outlet" src={navOutlet} alt="" />
            </div>
            <div className="cp-title" data-target="title"><span>My Bag (2): $614.00</span></div>

            <div className="cp-item">
              <img className="cp-item__photo" src={bag} alt="" />
              <div className="cp-item__body">
                <Bar w={168} h={10} r={4} tone={4} />
                <Bar w={92} h={7} r={3} tone={2} />
                <div className="cp-item__mid">
                  <span className="cp-qty" />
                  <Bar w={62} h={10} r={4} tone={4} />
                </div>
                <div className="cp-item__links">
                  <Bar w={96} h={8} r={4} tone={3} />
                  <Bar w={40} h={8} r={4} tone={3} />
                </div>
              </div>
            </div>

            {/* The subject: the promo row, real, marked in the case study's red */}
            <div className="cp-promo" data-mark={s.mark || undefined}>
              <div className="cp-field" data-target="field" data-focus={s.focus || undefined}>
                <span className="cp-field__text">
                  <span className="cp-caret" />
                  <span className="cp-field__hint">Redeem a promo code</span>
                </span>
                <span className="cp-field__apply">Apply code</span>
              </div>
              <div className="cp-promo__more">
                <span>Check available promos (2)</span>
                <Icon name="chevron-right" size={18} stroke={2} />
              </div>
            </div>

            <div className="cp-summary">
              <div className="cp-summary__title">Order Summary</div>
              <div className="cp-summary__row">
                <Bar w={64} h={9} r={4} tone={2} />
                <Bar w={58} h={9} r={4} tone={2} />
              </div>
            </div>

            <div className="cp-panel">
              <div className="cp-pay">
                <span className="cp-pay__btn cp-pay__btn--paypal">PayPal</span>
                <span className="cp-pay__btn cp-pay__btn--apple">Apple Pay</span>
                <span className="cp-pay__btn cp-pay__btn--amazon">Amazon Pay</span>
                <span className="cp-pay__btn cp-pay__btn--shop">Shop Pay</span>
              </div>
              <div className="cp-panel__note">Pay in installments over time</div>
              <div className="cp-pay">
                <span className="cp-pay__btn cp-pay__btn--klarna">Klarna</span>
                <span className="cp-pay__btn cp-pay__btn--afterpay">Afterpay</span>
              </div>
              <div className="cp-or">
                <span>OR</span>
              </div>
              <span className="cp-proceed">PROCEED TO CHECKOUT</span>
            </div>

            {/* The keyboard rises with the field's focus and leaves with the app */}
            <div className="cp-kb" data-open={s.focus || undefined}>
              <Keyboard suggestions={['', '', '']} />
            </div>
          </div>
        </Phone>
      )}
    </Stage>
  )
}
