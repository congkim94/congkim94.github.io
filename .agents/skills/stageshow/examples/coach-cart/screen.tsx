import type { ReactNode } from 'react'
import { Icon, Bar } from '../../kit'
import bag from './bag.png'
import navTab from './nav-tab.svg'
import navCoach from './nav-coach.svg'
import navOutlet from './nav-outlet.svg'
import './coach-cart.css'

// Coach's existing mobile cart, shared by coach-cart and coach-saved-old: the
// page that scrolls, and the sticky payment panel over it.

export const W = 446
export const H = 821
export const PHONE = 340

/** The page. What follows the order summary goes in as children. */
export function OldPage({ children }: { children?: ReactNode }) {
  return (
    <>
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
      {children}
    </>
  )
}

/** The panel. `guide` draws the red line along its top edge. */
export function OldPanel({ guide }: { guide?: boolean }) {
  return (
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
      {guide && <div className="cc-panel__guide" />}
    </div>
  )
}
