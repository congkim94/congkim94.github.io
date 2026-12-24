import type { ReactNode } from 'react'
import { Bar, Icon } from '../../kit'
import navCoach from '../coach-cart/nav-coach.svg'
import '../coach-steps-new/screen.css'
import './screen.css'

// Coach's existing two-step checkout, shared by coach-steps-old and
// coach-fields-old: its centered wordmark, bag line, joined fields and
// oxblood buttons, simplified to shapes where a scene is not about them.

export function OldTop({ express }: { express?: boolean }) {
  return (
    <>
      <div className="cx-nav"><img src={navCoach} alt="" /></div>
      <div className="cx-band">
        <div className="cx-bag"><Bar w={92} h={9} r={4} tone={4} /><Bar w={118} h={9} r={4} tone={4} /></div>
        {express && (
          <div className="cx-express">
            <Bar w={110} h={8} r={4} tone={3} />
            <div><span style={{ background: '#f7c65f' }} /><span style={{ background: '#f3d383' }} /><span style={{ background: '#ffb3c7' }} /></div>
          </div>
        )}
      </div>
    </>
  )
}

export function OldTitle({ step, children }: { step: string; children: ReactNode }) {
  return <div className="cx-title"><span>{step}</span><div>{children}</div></div>
}

/** The joined address fields. Words where the screenshots show them, bars for the rest. */
export function OldFields({ labels, filled = 0 }: { labels: (string | number)[]; filled?: number }) {
  return (
    <div className="cx-fields" data-target="fields">
      {labels.map((l, i) => (
        <div className="cx-field" key={i} data-filled={i < filled || undefined}>
          {typeof l === 'string' ? <span className="cx-field__label">{l}</span> : <span className="cx-field__label"><Bar w={l} h={9} r={4} tone={3} /></span>}
          <span className="cx-field__value"><Bar w={[92, 118, 176, 60, 104, 40, 72, 128, 164][i]} h={10} r={4} style={{ background: '#555' }} /></span>
        </div>
      ))}
    </div>
  )
}

export function OldShipping() {
  return (
    <div className="cx-ship">
      <Bar w={156} h={11} r={4} tone={4} />
      <Bar w={300} h={8} r={4} tone={3} />
      <div className="cx-ship__cards">{[0, 1].map((i) => <span key={i} data-on={i === 0 || undefined}><i /><span><Bar w={104} h={10} r={4} tone={4} /><Bar w={118} h={8} r={4} tone={3} /></span></span>)}</div>
      <div className="cx-ship__gift"><Bar w={128} h={11} r={4} tone={4} /><Icon name="chevron-right" size={18} stroke={2} /></div>
    </div>
  )
}
