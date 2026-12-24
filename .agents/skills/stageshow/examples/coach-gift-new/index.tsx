import { Stage, Phone, Icon, Bar, Collapse, Roll, type Act } from '../../kit'
import { Nav, Cart, Pay, W, H, PHONE } from '../coach-cart-new/screen'
import bag from '../coach-cart/bag.png'
import message from './message.jpg'
import wrap from './wrap.jpg'
import './coach-gift-new.css'

// The new cart, for "Gift options before checkout". Same page and phone as
// coach-cart-new.
//
// Story, four beats: the gift line in the cart is marked; a finger taps it and
// a sheet comes up with the two options for the bag; gift wrapping is ticked
// and Update sends the sheet down; the line now says what was added, and the
// cost takes its own row and the total rolls. The reset takes away what was
// added as one thing, so the loop ends on its opening frame.
//
// Real strings: the gift line, the sheet's title, options and button, and what
// they change in the summary. The rest is bars. Prices are the prototype's.

type S = { mark: boolean; open: boolean; tick: boolean; added: boolean }

const START: S = { mark: true, open: false, tick: false, added: false }
const REST = { x: 250, y: 330 }

const script = async (a: Act<S>) => {
  await a.wait(1100)
  a.mark('open')
  await a.click({ at: 'gift', x: 0.5, y: 0.5 })
  a.put({ open: true, mark: false })
  await a.wait(1300)
  a.mark('tick')
  await a.click({ at: 'wrap', x: 0.5, y: 0.5 })
  a.put({ tick: true })
  await a.wait(700)
  a.mark('update')
  await a.click({ at: 'update', x: 0.5, y: 0.5 })
  a.put({ open: false })
  await a.wait(320)
  a.put({ added: true })
  await a.wait(3000)
  a.mark('reset')
  a.put({ added: false, tick: false })
  await a.wait(350)
  a.put({ mark: true })
  await a.move(REST)
  await a.wait(900)
}

function Check({ on }: { on: boolean }) {
  return <span className="gn-check" data-on={on || undefined}><Icon name="check" size={14} stroke={3} /></span>
}

export default function CoachGiftNew() {
  return (
    <Stage<S> width={W} height={H} initial={START} poster={START} script={script} cursor={{ at: REST, style: 'touch' }} unframed className="cn gn">
      {(s) => (
        <Phone width={PHONE} className="cn-phone">
          <div className="cn-screen">
            <div className="cn-view">
              <Nav />
              <div className="cn-tabs">
                <span className="cn-tabs__on">Your Bag (1)</span>
                <Bar w={128} h={9} r={4} tone={3} />
              </div>
              <Cart
                gift={
                  <div className="gn-gift" data-mark={s.mark || undefined} data-target="gift">
                    <div className="gn-gift__line">
                      <Check on={s.added} />
                      <span>Gift Message and Gift Wrap</span>
                    </div>
                    <Collapse open={s.added}>
                      <div className="gn-gift__added"><span>Gift Wrap Added</span><span>$7.00</span></div>
                    </Collapse>
                  </div>
                }
                promo={
                  <div className="cn-row cn-row--more">
                    <Bar w={124} h={9} r={4} tone={3} />
                    <Icon name="plus" size={16} stroke={2} />
                  </div>
                }
                summary={
                  <>
                    <div className="cn-row"><span>Subtotal</span><span>$219.00</span></div>
                    <Collapse open={s.added}>
                      <div className="cn-row"><span>Gift Wrapping</span><span>$7.00</span></div>
                    </Collapse>
                    <div className="cn-row"><Bar w={124} h={9} r={4} tone={3} /><Bar w={40} h={9} r={4} tone={3} /></div>
                    <div className="cn-row"><Bar w={84} h={9} r={4} tone={3} /><Bar w={46} h={9} r={4} tone={3} /></div>
                    <div className="cn-row cn-row--total"><span>Total</span><Roll>{s.added ? '$226.00' : '$219.00'}</Roll></div>
                    <div className="cn-end">
                      <Pay />
                      <div className="cn-or"><span>OR</span></div>
                      <span className="cn-proceed">Proceed to Checkout</span>
                    </div>
                  </>
                }
              />
              <div className="gn-scrim" data-open={s.open || undefined} />
              <div className="gn-sheet" data-open={s.open || undefined}>
                <div className="gn-sheet__head">
                  <span>Gift Message &amp; Gift Wrap</span>
                  <span className="gn-sheet__close"><Icon name="close" size={18} stroke={2} /></span>
                </div>
                <div className="gn-sheet__item">
                  <img src={bag} alt="" />
                  <div>
                    <Bar w={124} h={9} r={4} tone={4} />
                    <Bar w={88} h={8} r={4} tone={3} />
                  </div>
                </div>
                <div className="gn-option">
                  <Check on={false} />
                  <img src={message} alt="" />
                  <span>Add Gift Messaging</span>
                </div>
                <div className="gn-option" data-target="wrap">
                  <Check on={s.tick} />
                  <img src={wrap} alt="" />
                  <span>Add Gift Wrapping<br />$7.00</span>
                </div>
                <span className="cn-proceed gn-sheet__update" data-target="update">Update</span>
              </div>
            </div>
          </div>
        </Phone>
      )}
    </Stage>
  )
}
