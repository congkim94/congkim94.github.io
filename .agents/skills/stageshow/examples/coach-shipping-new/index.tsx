import { Icon, type Act } from '../../kit'
import { CheckoutStage, Top, Delivery, Field, Arrives, Gift, Payment } from '../coach-steps-new/screen'

// The new checkout, for "Shipping method selection": the answer to
// coach-shipping-old, at the same length.
//
// Story: the date and the free shipping are stated, not asked, and marked. The
// other methods are still one tap away: a tap opens their sheet, and its close
// puts them away again.
//
// Real strings: the line, and the prototype's sheet.

type S = { mark: boolean; open: boolean }
const START: S = { mark: true, open: false }
const REST = { x: 300, y: 560 }

const script = async (a: Act<S>) => {
  await a.wait(1500)
  a.mark('open')
  await a.click({ at: 'more', x: 0.5, y: 0.5 })
  a.put({ open: true, mark: false })
  await a.wait(2100)
  a.mark('close')
  await a.click('close')
  a.put({ open: false })
  await a.wait(350)
  a.put({ mark: true })
  await a.move(REST, { duration: 300 })
  await a.wait(1300)
}

export default function CoachShippingNew() {
  return (
    <CheckoutStage<S> start={START} script={script} rest={REST} className="cn co">
      {(s) => ({
        screen: (
          <div className="cn-view">
            <Top express={false} />
            <Delivery>
              {[62, 92, 90, 74, 116].map((w) => <Field key={w} w={w} />)}
              <Arrives real mark={s.mark} />
              <Gift />
            </Delivery>
            <div className="co-gap" />
            <Payment />
            <div className="co-scrim" data-open={s.open || undefined} />
            <div className="co-sheet" data-open={s.open || undefined}>
              <div className="co-sheet__head"><span>Shipping Methods</span><span data-target="close"><Icon name="close" size={18} stroke={2} /></span></div>
              <div className="co-choice" data-on><div>Standard<small>3-5 Business Days</small></div><b>Free</b></div>
              <div className="co-choice"><div>Express<small>2-3 Business Days</small></div><b>$17.50</b></div>
              <div className="co-choice"><div>Overnight<small>Next Business Day</small></div><b>$30.00</b></div>
              <span className="cn-proceed">Update</span>
            </div>
          </div>
        ),
      })}
    </CheckoutStage>
  )
}
