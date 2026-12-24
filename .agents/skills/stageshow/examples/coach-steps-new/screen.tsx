import type { ReactNode } from 'react'
import { Stage, Phone, Icon, Bar, type Act } from '../../kit'
import { Nav, W, H, PHONE } from '../coach-cart-new/screen'
import bag from '../coach-cart/bag.png'
import './screen.css'

// Coach's new checkout with one item, shared by coach-steps-new and both
// shipping scenes and coach-fields-new. Same phone, nav, gutter and type as
// the cart scenes; order and proportions follow the published prototype. Each
// scene keeps its own subject in words and leaves the rest as bars.

export { W, H, PHONE }

/** The phone every checkout scene plays in, old and new. */
export function CheckoutStage<S extends object>({ start, script, rest, className, children }: {
  start: S; script: (a: Act<S>) => Promise<void>; rest: { x: number; y: number }; className: string; children: (s: S, rect: (n: string) => { x: number; y: number; width: number; height: number } | null) => { screen: ReactNode; over?: ReactNode }
}) {
  return (
    <Stage<S> width={W} height={H} initial={start} poster={start} script={script} cursor={{ at: rest, style: 'touch' }} unframed className={className}>
      {(s, rect) => {
        const { screen, over } = children(s, rect as never)
        return (
          <>
            <Phone width={PHONE} className="cn-phone" data-target="phone"><div className="cn-screen">{screen}</div></Phone>
            {over}
          </>
        )
      }}
    </Stage>
  )
}

/** Swipes a page in steps. `at` runs 0 to 1 over the page's scroll range. */
export function swiper<S extends { y: number }>(a: Act<S>, rest: { x: number; y: number }) {
  const view = a.rect('view')!
  const page = a.rect('page')!
  const pt = view.width / 402
  const max = Math.max(0, page.height - view.height) / pt
  return async (fromAt: number, toAt: number) => {
    const from = max * fromAt
    const to = max * toAt
    const travel = (to - from) * pt
    const first = { x: rest.x, y: travel > 0 ? rest.y : rest.y + travel }
    const last = { x: rest.x, y: first.y - travel }
    await a.move(first, { duration: 260 })
    await a.drag(last, (at, s) => a.put({ y: Math.min(max, Math.max(0, from + (s.y - at.y) / pt)) } as Partial<S>), { duration: 700 })
    a.put({ y: to } as Partial<S>)
  }
}

export function Field({ label, w = 96, value, error, target }: { label?: string; w?: number; value?: number; error?: string; target?: string }) {
  return (
    <div className="co-field" data-filled={value ? true : undefined} data-error={error ? true : undefined} data-target={target}>
      {label ? <span className="co-field__label">{label}</span> : <Bar w={w} h={9} r={4} tone={3} />}
      {label && <span className="co-field__value"><Bar w={value || 100} h={10} r={4} style={{ background: '#555' }} /></span>}
    </div>
  )
}

export function Gift() {
  return <div className="co-gift"><span /><Bar w={172} h={9} r={4} tone={3} /></div>
}

/** Bag total and express checkout, above the form. */
export function Top({ express = true }: { express?: boolean }) {
  return (
    <>
      <Nav />
      <div className="co-total">
        <img src={bag} alt="" />
        <div><span>Total</span><Bar w={52} h={8} r={4} tone={3} /></div>
        <div className="co-total__end"><span>$219.00</span><Bar w={84} h={8} r={4} tone={3} /></div>
      </div>
      <div className="co-gap" />
      {express && (
        <>
          <div className="co-express"><Bar w={104} h={8} r={4} tone={3} /><span className="co-pill"><Bar w={64} h={9} r={4} style={{ background: 'rgb(255 255 255 / 0.55)' }} /></span></div>
          <div className="co-gap" />
        </>
      )}
    </>
  )
}

export function Delivery({ children }: { children: ReactNode }) {
  return <div className="co-section"><div className="co-title">Delivery</div>{children}</div>
}

/** One line of when it arrives, as the new checkout shows it. */
export function Arrives({ real, mark }: { real?: boolean; mark?: boolean }) {
  return (
    <div className="co-arrives" data-mark={mark || undefined}>
      {real ? <div><span className="co-quiet">Arrives by</span> Friday, Jan 30</div> : <Bar w={150} h={9} r={4} tone={4} />}
      <div className="co-arrives__row">
        {real ? <span className="co-free">Free Shipping</span> : <span className="co-free"><Bar w={70} h={8} r={4} style={{ background: 'rgb(255 255 255 / 0.55)' }} /></span>}
        {real ? <span className="co-link" data-target="more">More shipping methods</span> : <Bar w={138} h={8} r={4} tone={3} />}
      </div>
    </div>
  )
}

export function Payment({ real, mark }: { real?: boolean; mark?: boolean }) {
  return (
    <div className="co-section co-pay" data-mark={mark || undefined}>
      {real ? <div className="co-title">Payment</div> : <Bar w={96} h={14} r={5} tone={4} style={{ margin: '6px 0' }} />}
      <div className="co-line"><Bar w={112} h={9} r={4} tone={3} /><Icon name="plus" size={16} stroke={2} /></div>
      <div className="co-ways">{[1, 2, 3, 4].map((n) => <span key={n} data-on={n === 1 || undefined}>{n === 1 ? <Icon name="card" size={20} stroke={1.75} /> : <Bar w={44} h={9} r={4} tone={3} />}</span>)}</div>
      <div className="co-field co-card">{real ? <><span>Card number</span><span>MM/YY</span><span>CVV</span></> : <><Bar w={120} h={9} r={4} tone={3} /><Bar w={46} h={9} r={4} tone={3} /><Bar w={34} h={9} r={4} tone={3} /></>}</div>
      <span className="cn-proceed co-order">{real ? 'Place Your Order' : <Bar w={128} h={9} r={4} style={{ background: 'rgb(255 255 255 / 0.55)' }} />}</span>
    </div>
  )
}

/** A count of the form's fields, as coach-cart measures its panel. */
export function Measure({ box, phone, text, good }: { box: { y: number; height: number } | null; phone: { x: number; width: number } | null; text: string; good?: boolean }) {
  if (!box || !phone || !box.height) return null
  const x = phone.x + phone.width + 18
  return (
    <div className="co-dim" data-good={good || undefined} style={{ left: x, top: box.y, height: box.height }}>
      <span className="co-dim__chip">{text}</span>
    </div>
  )
}
