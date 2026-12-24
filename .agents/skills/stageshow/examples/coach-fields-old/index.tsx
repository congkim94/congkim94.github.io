import type { Act } from '../../kit'
import { CheckoutStage, Measure } from '../coach-steps-new/screen'
import { OldTop, OldTitle, OldFields, OldShipping } from '../coach-steps-old/screen'

// The existing address form, for "Streamline the form fields".
//
// Story: the form's nine fields are measured, then filled one after another.
//
// Real strings: the step's name and the five labels the screenshots show. The
// other four are bars: no capture names them.

type S = { filled: number }
const START: S = { filled: 0 }
const REST = { x: 260, y: 700 }

const script = async (a: Act<S>) => {
  await a.wait(900)
  a.mark('fill')
  for (let i = 1; i <= 9; i++) { a.put({ filled: i }); await a.wait(430) }
  await a.wait(2067)
  a.mark('clear')
  a.put({ filled: 0 })
  await a.wait(1100)
}

export default function CoachFieldsOld() {
  return (
    <CheckoutStage<S> start={START} script={script} rest={REST} className="cn co">
      {(s, rect) => ({
        screen: (
          <div className="cn-view">
            <OldTop />
            <OldTitle step="STEP 1 OF 2">Add Your Address</OldTitle>
            <OldFields filled={s.filled} labels={['First Name', 'Last Name', 'Address', 118, 48, 58, 72, 'Phone for Delivery Contact', 'Email for Order Details']} />
            <OldShipping />
          </div>
        ),
        over: <Measure box={rect('fields')} phone={rect('phone')} text="9 fields" />,
      })}
    </CheckoutStage>
  )
}
