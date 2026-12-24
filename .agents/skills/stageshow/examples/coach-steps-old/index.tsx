import { Bar, type Act } from '../../kit'
import { CheckoutStage, swiper } from '../coach-steps-new/screen'
import { OldTop, OldTitle, OldFields, OldShipping } from './screen'

// The existing checkout, for "Removing Continue to Payment button".
//
// Story: a finger swipes through the whole first step, and at its end a button
// stands between it and payment, which is grayed out below. It is marked,
// then tapped, and only then does step two light up and come into place. Two
// swipes return to the top.
//
// Real strings: the steps' names, the button, and the card fields. The button's
// words are those of the live site's last version, which the study's heading uses.

type S = { y: number; mark: boolean; two: boolean }
const START: S = { y: 0, mark: false, two: false }
const REST = { x: 270, y: 560 }

const script = async (a: Act<S>) => {
  const swipe = swiper(a, REST)
  await a.wait(800)
  a.mark('through')
  await swipe(0, 0.4)
  await swipe(0.4, 0.71)
  a.put({ mark: true })
  await a.wait(1100)
  await a.click({ at: 'next', x: 0.5, y: 0.5 })
  a.put({ two: true, mark: false })
  await a.wait(350)
  await swipe(0.71, 1)
  await a.wait(1500)
  a.mark('back')
  await swipe(1, 0.5)
  a.put({ two: false })
  await swipe(0.5, 0)
  await a.move(REST, { duration: 200 })
  await a.wait(600)
}

export default function CoachStepsOld() {
  return (
    <CheckoutStage<S> start={START} script={script} rest={REST} className="cn co">
      {(s) => ({
        screen: (
          <div className="cn-view" data-target="view" style={{ ['--cn-fade' as string]: `${Math.min(s.y, 18)}px` }}>
            <div className="cn-page" data-target="page" style={{ transform: `translateY(${-s.y}px)` }}>
              <OldTop express />
              <OldTitle step="STEP 1 OF 2">Add Your Address</OldTitle>
              <OldFields labels={[84, 82, 66, 104, 48, 40, 62, 148, 142]} />
              <OldShipping />
              <div style={{ height: 28 }} />
              <div className="cx-next" data-mark={s.mark || undefined} data-target="next"><span className="cx-button">CONTINUE TO PAYMENT</span></div>
              <div className="cx-two" data-on={s.two || undefined}>
                <OldTitle step="STEP 2 OF 2">Payment</OldTitle>
                <div className="cx-two__body">
                  <div className="cx-two__way" data-on><i /><Bar w={150} h={10} r={4} tone={4} /></div>
                  <div className="cx-two__card"><div>Card number</div><div><span>MM/YY</span><span>CVV</span></div></div>
                  <div className="cx-two__way"><i /><Bar w={96} h={10} r={4} tone={3} /></div>
                  <div className="cx-two__way"><i /><Bar w={118} h={10} r={4} tone={3} /></div>
                  <div className="cx-two__way"><i /><Bar w={86} h={10} r={4} tone={3} /></div>
                </div>
                <div className="cx-next"><span className="cx-button"><Bar w={150} h={9} r={4} style={{ background: 'rgb(255 255 255 / 0.55)' }} /></span></div>
              </div>
            </div>
          </div>
        ),
      })}
    </CheckoutStage>
  )
}
