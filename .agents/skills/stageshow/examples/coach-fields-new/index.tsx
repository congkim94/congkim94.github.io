import type { Act } from '../../kit'
import { CheckoutStage, Measure, Top, Delivery, Field, Arrives, Gift, Payment } from '../coach-steps-new/screen'

// The new delivery form, for "Streamline the form fields": the answer to
// coach-fields-old, at the same length.
//
// Story: five fields, measured. Email is left empty, so it says so in place;
// it is filled, the message goes, and the rest follow. The gaps hold the
// message's height, so the form and its measure never move.
//
// Real strings: the section's name, the five labels, and the prototype's own
// error message.

type S = { filled: boolean[]; error: boolean }
const NONE = [false, false, false, false, false]
const START: S = { filled: NONE, error: false }
const REST = { x: 250, y: 660 }
const LABELS = ['Email', 'First Name', 'Last Name', 'Address', 'Phone number']
const WIDTHS = [152, 64, 82, 190, 112]

const script = async (a: Act<S>) => {
  const fill = (n: number) => a.put({ filled: NONE.map((_, i) => i < n) })
  await a.wait(900)
  a.mark('empty')
  // Past the email, into the next field: the one left behind speaks up
  await a.click({ at: 'f1', x: 0.6, y: 0.5 })
  a.put({ error: true })
  await a.wait(1100)
  a.mark('fix')
  await a.click({ at: 'f0', x: 0.6, y: 0.5 })
  a.put({ error: false })
  fill(1)
  await a.wait(500)
  for (let i = 2; i <= 5; i++) { fill(i); await a.wait(430) }
  await a.move(REST, { duration: 200 })
  await a.wait(900)
  a.mark('clear')
  a.put({ filled: NONE })
  await a.wait(1000)
}

export default function CoachFieldsNew() {
  return (
    <CheckoutStage<S> start={START} script={script} rest={REST} className="cn co">
      {(s, rect) => ({
        screen: (
          <div className="cn-view">
            <Top express={false} />
            <Delivery>
              <div className="co-form" data-target="fields">
                {LABELS.map((l, i) => (
                  <div className="co-form__row" key={l}>
                    <Field label={l} target={`f${i}`} value={s.filled[i] ? WIDTHS[i] : 0} error={i === 0 && s.error ? 'x' : undefined} />
                    {i === 0 && <div className="co-error" data-on={s.error || undefined}>Email is required</div>}
                  </div>
                ))}
              </div>
              <Arrives />
              <Gift />
            </Delivery>
            <div className="co-gap" />
            <Payment />
          </div>
        ),
        over: <Measure box={rect('fields')} phone={rect('phone')} text="5 fields" good />,
      })}
    </CheckoutStage>
  )
}
