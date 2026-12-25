import { useEffect, useRef } from 'react'
import { ArrowRight } from 'lucide-react'
import { Doodle } from './Doodle'
import { SERVICES, formatPrice } from './services'

const Value = ({ value }) => (
  value?.todo ? <mark className="todo">待補：{value.todo}</mark> : value
)

export function InfoPage({ page, portrait, bookingLabel }) {
  const headingRef = useRef(null)

  useEffect(() => {
    window.scrollTo(0, 0)
    headingRef.current?.focus({ preventScroll: true })
  }, [page.id])

  return (
    <main className="info">
      <div className="info-banner">
        <div>
          <h1 ref={headingRef} tabIndex={-1}>{page.title}</h1>
          <p>{page.lead}</p>
        </div>
        {portrait}
      </div>

      <div className="info-body">
        {page.draft && <p className="draft">草稿：上線前請確認內容，並補上標示「待補」的地方。</p>}

        {page.sections.map(section => (
          <section key={section.title || section.category} id={section.id}>
            <h2>
              {section.category && <Doodle name={section.category} />}
              {section.title || section.category}
            </h2>
            {section.text && <p>{section.text}</p>}
            {section.rows && (
              <dl>
                {section.rows.map(([label, value]) => (
                  <div key={label}><dt>{label}</dt><dd><Value value={value} /></dd></div>
                ))}
              </dl>
            )}
            {section.items && (
              <ul className="bullets">{section.items.map(item => <li key={item}>{item}</li>)}</ul>
            )}
            {page.id === 'services' && section.category && (
              <div className="menu info-prices">
                {SERVICES[section.category].map(item => (
                  <p key={item.id}>
                    <span>{item.name}</span>
                    <span className="menu-time">{item.duration} 分</span>
                    <span className="menu-price">{formatPrice(item.price)}</span>
                  </p>
                ))}
              </div>
            )}
          </section>
        ))}

        {page.note && <p className="fine-print">{page.note}</p>}
        <a className="btn btn-main" href="#booking">{bookingLabel}<ArrowRight size={18} aria-hidden="true" /></a>
      </div>
    </main>
  )
}
