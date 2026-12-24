import type { Act } from '../../kit'
import { CheckoutStage, Top, Delivery, Field, Gift, Payment } from '../coach-steps-new/screen'

// The first version of the new checkout, for "Shipping method selection": every
// customer is asked to choose, though most take the free one.
//
// Story: the choice is marked; a finger swipes the cards to see what else there
// is, looks, and swipes back to the one that was already chosen.
//
// Real strings: the methods, as in the study's own capture.

type S = { x: number; mark: boolean }
const START: S = { x: 0, mark: true }
const REST = { x: 300, y: 560 }

const script = async (a: Act<S>) => {
  const view = a.rect('cards')
  const row = a.rect('row')
  if (!view || !row) return
  const pt = view.width / 386
  const max = Math.max(0, row.width - view.width) / pt
  const y = view.y + view.height * 0.55
  const right = { x: view.x + view.width * 0.78, y }
  const left = { x: right.x - max * pt, y }
  await a.wait(1200)
  a.mark('look')
  await a.move(right, { duration: 300 })
  await a.drag(left, (at, s) => a.put({ x: Math.min(max, Math.max(0, (s.x - at.x) / pt)) }), { duration: 600 })
  a.put({ x: max })
  await a.wait(1800)
  a.mark('back')
  await a.drag(right, (at, s) => a.put({ x: Math.min(max, Math.max(0, max - (at.x - s.x) / pt)) }), { duration: 600 })
  a.put({ x: 0 })
  await a.move(REST, { duration: 300 })
  await a.wait(1200)
}

export default function CoachShippingOld() {
  return (
    <CheckoutStage<S> start={START} script={script} rest={REST} className="cn co">
      {(s) => ({
        screen: (
          <div className="cn-view">
            <Top express={false} />
            <Delivery>
              {[62, 92, 90, 74, 116].map((w) => <Field key={w} w={w} />)}
              <div style={{ height: 2 }} />
              <div className="co-methods" data-mark={s.mark || undefined}>
                <div className="co-methods__title">Shipping Methods</div>
                <div className="co-methods__view" data-target="cards">
                  <div className="co-methods__row" data-target="row" style={{ transform: `translateX(${-s.x}px)` }}>
                    <div className="co-method" data-on><span>Standard - Free</span><span>Arrives by Friday, Jan 30</span></div>
                    <div className="co-method"><span>Express - $17.50</span><span>Arrives by Thursday, Jan 29</span></div>
                  </div>
                </div>
              </div>
              <div style={{ height: 2 }} />
              <Gift />
            </Delivery>
            <div className="co-gap" />
            <Payment />
          </div>
        ),
      })}
    </CheckoutStage>
  )
}
