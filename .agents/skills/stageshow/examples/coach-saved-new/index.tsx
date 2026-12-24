import { Stage, Phone, Icon, Bar, Tabs, type Act } from '../../kit'
import { Nav, Cart, Pay, W, H, PHONE } from '../coach-cart-new/screen'
import bag from './bag.jpg'
import charm from './charm.jpg'
import sneaker from './sneaker.jpg'
import tote from './tote.jpg'
import './coach-saved-new.css'

// The new cart, for "Saved items get their own tab": the answer to
// coach-saved-old. Same phone and the same length, so the two play side by
// side, and here the saved items are one tap away while the old cart is still
// being searched.
//
// Story, two beats: the tab at the top of the page is marked; a finger taps
// it, the line slides over and the saved items take the page, each ready to go
// back in the bag. A tap on Your Bag returns to the opening frame.
//
// Real strings: both tabs, the summary's heading, Add to Bag, and the payment
// buttons. The rest is bars.

type S = { tab: 0 | 1; mark: boolean }

const START: S = { tab: 0, mark: true }
const REST = { x: 250, y: 330 }

const script = async (a: Act<S>) => {
  await a.wait(1300)
  a.mark('tap')
  await a.click({ at: 'saved', x: 0.5, y: 0.5 })
  a.put({ tab: 1, mark: false })
  await a.wait(3400)
  a.mark('back')
  await a.click({ at: 'bag', x: 0.5, y: 0.5 })
  a.put({ tab: 0 })
  await a.wait(600)
  a.put({ mark: true })
  await a.move(REST)
  await a.wait(1630)
}

export default function CoachSavedNew() {
  return (
    <Stage<S> width={W} height={H} initial={START} poster={START} script={script} cursor={{ at: REST, style: 'touch' }} unframed className="cn sn">
      {(s) => (
        <Phone width={PHONE} className="cn-phone">
          <div className="cn-screen">
            <div className="cn-view">
              <Nav />
              <Tabs
                className="sn-tabs"
                value={s.tab}
                targets={['bag', 'saved']}
                items={['Your Bag (1)', <span className="sn-tab" data-mark={s.mark || undefined} key="saved">Saved For Later (4)</span>]}
              />
              <div className="sn-panes">
                <div className="sn-pane" data-on={s.tab === 0 || undefined}>
                  <Cart
                    promo={
                      <div className="cn-row cn-row--more">
                        <Bar w={124} h={9} r={4} tone={3} />
                        <Icon name="plus" size={16} stroke={2} />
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
                <div className="sn-pane sn-grid" data-on={s.tab === 1 || undefined}>
                  {[bag, charm, sneaker, tote].map((src, i) => (
                    <div className="sn-item" key={src}>
                      <img src={src} alt="" />
                      <Bar w={[136, 104, 128, 112][i]} h={9} r={4} tone={4} />
                      <Bar w={[44, 36, 44, 40][i]} h={9} r={4} tone={3} />
                      <span className="sn-item__add">Add to Bag</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </Phone>
      )}
    </Stage>
  )
}
