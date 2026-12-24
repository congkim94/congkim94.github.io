import type { ReactNode } from 'react'
import { Icon, Bar } from '../../kit'
import bag from '../coach-cart/bag.png'
import navTab from '../coach-cart/nav-tab.svg'
import navCoach from '../coach-cart/nav-coach.svg'
import navOutlet from '../coach-cart/nav-outlet.svg'
import './screen.css'

// Coach's new mobile cart with one item, simplified the way coach-cart and
// coach-promo simplify the old one: same phone, same nav, same 16px gutter
// and type sizes, so an old and a new figure read as a pair. Each scene keeps
// its own subject in words and leaves the rest as bars. Order and proportions
// follow the launched page.

export const W = 446
export const H = 821
export const PHONE = 340

export function Nav() {
  return (
    <div className="cn-nav">
      <img className="cn-nav__tab" src={navTab} alt="" />
      <img className="cn-nav__coach" src={navCoach} alt="" />
      <img className="cn-nav__outlet" src={navOutlet} alt="" />
    </div>
  )
}

/** The cart under its tabs. `gift` replaces the simplified gift line. */
export function Cart({ promo, gift, summary, children }: { promo: ReactNode; gift?: ReactNode; summary: ReactNode; children?: ReactNode }) {
  return (
    <>
      <div className="cn-item">
        <img className="cn-item__photo" src={bag} alt="" />
        <div className="cn-item__body">
          <Bar w={148} h={10} r={4} tone={4} />
          <Bar w={48} h={10} r={4} tone={4} />
          <Bar w={104} h={7} r={3} tone={3} />
          <div className="cn-item__qty">
            <span className="cn-item__minus" />
            <Bar w={10} h={9} r={3} tone={4} />
            <Icon name="plus" size={14} stroke={2} />
          </div>
          <div className="cn-item__links">
            <Bar w={74} h={8} r={4} tone={3} />
            <Bar w={46} h={8} r={4} tone={3} />
          </div>
        </div>
        <div className="cn-item__ship">
          <div className="cn-item__when">
            <Bar w={84} h={9} r={4} tone={4} />
            <Bar w={112} h={8} r={4} tone={3} />
          </div>
          <Bar w={84} h={8} r={4} tone={3} />
        </div>
      </div>

      {gift ?? (
        <div className="cn-gift">
          <span className="cn-gift__box" />
          <Bar w={172} h={9} r={4} tone={3} />
        </div>
      )}

      <div className="cn-summary">
        <div className="cn-summary__title">Order Summary</div>
        {promo}
        {summary}
      </div>
      {children}
    </>
  )
}

/** The whole page, for scenes that are not about the tabs. */
export function Page(props: { promo: ReactNode; summary: ReactNode; children?: ReactNode }) {
  return (
    <>
      <Nav />
      <div className="cn-tabs">
        <span className="cn-tabs__on">Your Bag (1)</span>
        <Bar w={128} h={9} r={4} tone={3} />
      </div>
      <Cart {...props} />
    </>
  )
}

export function Pay() {
  return (
    <div className="cn-pay">
      <span className="cn-pay__btn cn-pay__btn--apple">Apple Pay</span>
      <span className="cn-pay__btn cn-pay__btn--shop">Shop Pay</span>
      <span className="cn-pay__btn cn-pay__btn--paypal">PayPal</span>
      <span className="cn-pay__btn cn-pay__btn--amazon">Amazon Pay</span>
      <span className="cn-pay__btn cn-pay__btn--klarna">Klarna</span>
      <span className="cn-pay__btn cn-pay__btn--afterpay">Afterpay</span>
      <span className="cn-pay__btn cn-pay__btn--affirm">Affirm</span>
    </div>
  )
}
