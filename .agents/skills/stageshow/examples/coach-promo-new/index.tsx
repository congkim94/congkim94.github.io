import { Stage, Phone, Icon, Bar, Collapse, type Act } from '../../kit'
import { Page, Pay, W, H, PHONE } from '../coach-cart-new/screen'

// The new cart, for "The promo code steps back": the answer to coach-promo.
// Same phone and the same clock, so the two play side by side.
//
// Story, three beats: the promo code is one marked line in the order summary;
// a finger taps it, its plus turns to a close, and the field opens under it as
// the rows below make room; a tap on the close folds it away and the mark
// returns, so the loop ends on its opening frame.
//
// Real strings: the bag tab, the summary's heading, the promo line and its
// field, and the payment buttons under the summary. The rest is bars.
// Ground: transparent. The case study's page is the ground in every theme.

type S = { mark: boolean; open: boolean }

const START: S = { mark: true, open: false }
const REST = { x: 250, y: 420 }

const script = async (a: Act<S>) => {
  await a.wait(1100)
  a.mark('tap')
  await a.click({ at: 'line', x: 0.5, y: 0.5 })
  a.put({ open: true, mark: false })
  await a.wait(3000)
  a.mark('close')
  await a.click('sign')
  a.put({ open: false })
  await a.wait(700)
  a.put({ mark: true })
  await a.move(REST)
  await a.wait(900)
}

export default function CoachPromoNew() {
  return (
    <Stage<S> width={W} height={H} initial={START} poster={START} script={script} cursor={{ at: REST, style: 'touch' }} unframed className="cn">
      {(s) => (
        <Phone width={PHONE} className="cn-phone">
          <div className="cn-screen">
            <div className="cn-view">
              <Page
                promo={
                  <div className="cn-promo">
                    <div className="cn-promo__line" data-target="line" data-mark={s.mark || undefined}>
                      <span>Add a Promo Code</span>
                      <span className="cn-promo__sign" data-target="sign" data-open={s.open || undefined}><Icon name="plus" size={18} stroke={2} /></span>
                    </div>
                    <Collapse open={s.open}>
                      <div className="cn-promo__form">
                        <span className="cn-promo__field">Promo code</span>
                        <span className="cn-promo__redeem">Redeem</span>
                      </div>
                    </Collapse>
                  </div>
                }
                summary={
                  <>
                    <div className="cn-row"><Bar w={64} h={9} r={4} tone={3} /><Bar w={58} h={9} r={4} tone={3} /></div>
                    <div className="cn-row"><Bar w={124} h={9} r={4} tone={3} /><Bar w={40} h={9} r={4} tone={3} /></div>
                    <div className="cn-row"><Bar w={84} h={9} r={4} tone={3} /><Bar w={46} h={9} r={4} tone={3} /></div>
                    <div className="cn-row cn-row--total"><Bar w={52} h={11} r={4} tone={4} /><Bar w={64} h={11} r={4} tone={4} /></div>
                    <div className="cn-end">
                      <Pay />
                      <div className="cn-or"><span>OR</span></div>
                      <span className="cn-proceed">Proceed to Checkout</span>
                    </div>
                  </>
                }
              />
            </div>
          </div>
        </Phone>
      )}
    </Stage>
  )
}
