import { Stage, Phone, Icon, Bar, type Act } from '../../kit'
import { Page, Pay, W, H, PHONE } from './screen'

// The new cart, for "The buttons no longer stick": the answer to coach-cart.
// Same phone, same gesture, same clock, so the two play side by side.
//
// Story, one gesture and its answer: a finger drags the page up, the whole
// order summary reads down to its total with nothing over it, and the payment
// buttons arrive after the total as part of the page. They are marked once
// the page rests. The finger drags back, so the loop ends where it began.
//
// Real strings: the bag tab, the summary down to its total, and the buttons.
// The item, delivery, gift, promo and tax lines are bars.
// Ground: transparent. The case study's page is the ground in every theme.

type S = { y: number; mark: boolean }

const START: S = { y: 0, mark: false }
const REST = { x: 270, y: 610 }

const script = async (a: Act<S>) => {
  const view = a.rect('view')
  const page = a.rect('page')
  if (!view || !page) return
  const pt = view.width / 402
  const max = Math.max(0, page.height - view.height) / pt
  const x = view.x + view.width * 0.64
  const low = REST.y
  const high = low - max * pt
  await a.move({ x, y: low })
  await a.wait(900)
  a.mark('read')
  await a.drag({ x, y: high }, (at, from) => a.put({ y: Math.min(max, Math.max(0, (from.y - at.y) / pt)) }), { duration: 1000 })
  a.put({ mark: true })
  await a.wait(2600)
  a.mark('back')
  a.put({ mark: false })
  await a.drag({ x, y: low }, (at, from) => a.put({ y: Math.min(max, Math.max(0, max - (at.y - from.y) / pt)) }), { duration: 1000 })
  a.put({ y: 0 })
  await a.move(REST)
  await a.wait(1200)
}

export default function CoachCartNew() {
  return (
    <Stage<S> width={W} height={H} initial={START} poster={START} script={script} cursor={{ at: REST, style: 'touch' }} unframed className="cn">
      {(s) => (
        <Phone width={PHONE} className="cn-phone">
          <div className="cn-screen">
            <div className="cn-view" data-target="view" style={{ ['--cn-fade' as string]: `${Math.min(s.y, 18)}px` }}>
              <div className="cn-page" data-target="page" style={{ transform: `translateY(${-s.y}px)` }}>
                <Page
                  promo={
                    <div className="cn-row cn-row--more">
                      <Bar w={124} h={9} r={4} tone={3} />
                      <Icon name="plus" size={16} stroke={2} />
                    </div>
                  }
                  summary={
                    <>
                      <div className="cn-row"><span>Subtotal</span><span>$219.00</span></div>
                      <div className="cn-row"><span>Standard Shipping</span><span>FREE</span></div>
                      <div className="cn-row"><Bar w={84} h={9} r={4} tone={3} /><Bar w={46} h={9} r={4} tone={3} /></div>
                      <div className="cn-row cn-row--total"><span>Total</span><span>$219.00</span></div>
                      <div className="cn-end" data-mark={s.mark || undefined}>
                        <Pay />
                        <div className="cn-or"><span>OR</span></div>
                        <span className="cn-proceed">Proceed to Checkout</span>
                      </div>
                    </>
                  }
                >
                  <div className="cn-more">
                    <div><Bar w={118} h={9} r={4} tone={3} /><Icon name="chevron-right" size={16} stroke={2} /></div>
                    <div><Bar w={92} h={9} r={4} tone={3} /><Icon name="chevron-right" size={16} stroke={2} /></div>
                  </div>
                </Page>
              </div>
            </div>
          </div>
        </Phone>
      )}
    </Stage>
  )
}
