import { Bar, type Act } from '../../kit'
import { CheckoutStage, swiper, Top, Delivery, Field, Arrives, Gift, Payment } from './screen'

// The new checkout, for "Removing Continue to Payment button": the answer to
// coach-steps-old, at the same length.
//
// Story: one swipe takes the finger from delivery straight into payment, with
// no button and nothing grayed out on the way. Payment is marked, and one more
// swipe goes back.
//
// Real strings: the section names, the card fields, the total, and the last button.

type S = { y: number; mark: boolean }
const START: S = { y: 0, mark: false }
const REST = { x: 270, y: 610 }

const script = async (a: Act<S>) => {
  const swipe = swiper(a, REST)
  await a.wait(800)
  a.mark('through')
  await swipe(0, 0.5)
  await swipe(0.5, 1)
  a.put({ mark: true })
  await a.wait(3000)
  a.mark('back')
  a.put({ mark: false })
  await swipe(1, 0.5)
  await swipe(0.5, 0)
  await a.move(REST, { duration: 200 })
  await a.wait(2933)
}

export default function CoachStepsNew() {
  return (
    <CheckoutStage<S> start={START} script={script} rest={REST} className="cn co">
      {(s) => ({
        screen: (
          <div className="cn-view" data-target="view" style={{ ['--cn-fade' as string]: `${Math.min(s.y, 18)}px` }}>
            <div className="cn-page" data-target="page" style={{ transform: `translateY(${-s.y}px)` }}>
              <Top />
              <Delivery>
                <Field w={62} />
                <div className="co-check"><span /><Bar w={210} h={8} r={4} tone={3} /></div>
                {[92, 90, 74, 116].map((w) => <Field key={w} w={w} />)}
                <Arrives />
                <Gift />
              </Delivery>
              <div className="co-gap" />
              <Payment real mark={s.mark} />
            </div>
          </div>
        ),
      })}
    </CheckoutStage>
  )
}
