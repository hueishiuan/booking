import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, ArrowRight, Check, Clock3, RotateCw } from 'lucide-react'
import { Doodle } from './Doodle'
import { InfoPage } from './InfoPage'
import { SiteMenu } from './SiteMenu'
import { SERVICES, formatPrice } from './services'
import { BOOKING_PAGE, INFO_PAGES } from './siteInfo'
import { useAvailability } from './useAvailability'
import './index.css'

const GAS_API_URL = import.meta.env.VITE_GAS_API_URL || 'https://script.google.com/macros/s/AKfycbxliN7yRsvTNmmqw1ZnLseIYp3IlXjuBsJpnFUuiHoPwxwlYvImB3815WRv81tQLXA16w/exec'

const BOOKING_TIMES = [
  '14:00', '14:30', '15:00', '15:30', '16:00', '16:30', '17:00',
  '17:30', '18:00', '18:30', '19:00', '19:30', '20:00',
]

// Mock Data
const STYLISTS = [
  {
    id: 1, name: '苗苗', role: '調理身體 / 希塔療癒', image: `${import.meta.env.BASE_URL}miaomiao_cutout.png`,
    // 首頁標題下的專長，會跟著插畫歪頭的方向（左、右）輪流亮起
    skills: [
      { label: '調理身體', doodle: '牛角經絡調理' },
      { label: '希塔療癒', doodle: '希塔療癒-深度挖掘' },
    ],
    // 動畫圖層（由下到上），每張圖直向排列 3 格線條微抖的畫面
    layers: ['body', 'chopsticks', 'head'].map(part => ({
      part,
      src: `${import.meta.env.BASE_URL}miaomiao_${part}.webp`,
    })),
  },
]

// 有圖層的療癒師會動，沒有的就顯示靜態圖
const CANCELLATION_PAGE = INFO_PAGES.find(page => page.id === 'cancellation')

const BrandRow = ({ currentId, disabled, onHome }) => (
  <div className="brand-row">
    <a className="brand" href="#booking" onClick={onHome}>古德號</a>
    <SiteMenu currentId={currentId} disabled={disabled} />
  </div>
)

const Portrait = ({ stylist }) => (
  <div className="portrait">
    {stylist.layers ? (
      <div className="figure" role="img" aria-label={`${stylist.name}的插畫`}>
        {stylist.layers.map(({ part, src }) => (
          <span key={part} className={`layer layer-${part}`} style={{ backgroundImage: `url(${src})` }} />
        ))}
      </div>
    ) : (
      <img src={stylist.image} alt={`${stylist.name}的插畫`} />
    )}
    <svg className="floaters" viewBox="0 0 100 100" aria-hidden="true">
      <path className="floater-heart" d="M7 26c-5-3-6-6-5-8 1-3 4-2 5 0 1-2 4-3 5 0 1 2 0 5-5 8Z" />
      <path className="floater-star" d="M92 12v7M88.5 15.5h7" />
      <path className="floater-star late" d="M14 5v5M11.5 7.5h5" />
      <path className="floater-heart late" d="M94 36c-4-2-5-5-4-6 1-2 3-2 4 0 1-2 3-2 4 0 1 1 0 4-4 6Z" />
    </svg>
  </div>
)

const STEPS = ['療癒師', '服務', '時間', '資料', '確認']
const WEEKDAYS = ['日', '一', '二', '三', '四', '五', '六']
const MAX_DURATION = 120
const EMPTY_CUSTOMER = { name: '', phone: '', email: '' }
// 只有一位療癒師時直接帶入，不用多點一次
const DEFAULT_STYLIST = STYLISTS.length === 1 ? STYLISTS[0] : null

const formatDateLabel = (dateKey) => {
  const [year, month, day] = dateKey.split('-').map(Number)
  return `${month}月${day}日（${WEEKDAYS[new Date(year, month - 1, day).getDay()]}）`
}

const addMinutes = (time, minutes) => {
  const [hour, minute] = time.split(':').map(Number)
  const total = hour * 60 + minute + minutes
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`
}

const getCustomerErrors = ({ name, phone, email }) => ({
  name: name.trim() ? '' : '請填寫姓名',
  phone: phone.replace(/\D/g, '').length >= 8 ? '' : '請填寫完整的電話號碼',
  email: !email.trim() || /^\S+@\S+\.\S+$/.test(email.trim()) ? '' : 'Email 格式好像不太對',
})

const formatDateKey = (date) => {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

// 明天起三週
const getBookingDates = () => Array.from({ length: 21 }, (_, i) => {
  const date = new Date()
  date.setDate(date.getDate() + i + 1)
  return date
})

const getDefaultDate = () => formatDateKey(getBookingDates()[0])

// 用網址的 #… 切換頁面，GitHub Pages 重新整理或分享連結都能開到同一頁
const getInfoPage = () => INFO_PAGES.find(page => `#${page.id}` === window.location.hash) || null

function App() {
  const [infoPage, setInfoPage] = useState(getInfoPage)
  const [step, setStep] = useState(1)

  // State for selections
  const [selectedStylist, setSelectedStylist] = useState(DEFAULT_STYLIST)
  const [selectedServices, setSelectedServices] = useState([])
  const [selectedDate, setSelectedDate] = useState(getDefaultDate)
  const [selectedTime, setSelectedTime] = useState(null)
  const [customerInfo, setCustomerInfo] = useState(EMPTY_CUSTOMER)
  const [touched, setTouched] = useState({})
  const headingRef = useRef(null)
  const doneRef = useRef(null)
  const isFirstRender = useRef(true)
  const [showSuccessModal, setShowSuccessModal] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState('')

  const handleNext = () => setStep(s => Math.min(s + 1, 5))
  const handlePrev = () => setStep(s => Math.max(s - 1, 1))
  const selectedDuration = selectedServices.reduce((acc, service) => acc + service.duration, 0)

  const totalPrice = selectedServices.reduce((acc, service) => acc + service.price, 0)
  const customerErrors = getCustomerErrors(customerInfo)

  useEffect(() => {
    const onHashChange = () => setInfoPage(getInfoPage())
    window.addEventListener('hashchange', onHashChange)
    return () => window.removeEventListener('hashchange', onHashChange)
  }, [])

  useEffect(() => {
    document.title = infoPage ? `${infoPage.title}｜苗苗` : '苗苗｜線上預約'
  }, [infoPage])

  // 換步驟時回到頁首，並讓螢幕報讀器唸出新標題
  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false
      return
    }
    if (infoPage) return
    window.scrollTo(0, 0)
    headingRef.current?.focus({ preventScroll: true })
  }, [step, infoPage])

  useEffect(() => {
    if (showSuccessModal) doneRef.current?.focus()
  }, [showSuccessModal])

  const isTimeStep = step === 3
  const prefetchDates = useMemo(
    () => (isTimeStep ? getBookingDates().map(formatDateKey) : null),
    [isTimeStep],
  )
  const availability = useAvailability({
    apiUrl: GAS_API_URL,
    stylistId: selectedStylist?.id,
    duration: selectedDuration,
    date: selectedDate,
    prefetchDates,
    openTimes: BOOKING_TIMES,
  })
  const dayEntry = availability.getEntry(selectedDate)
  const isTimeAvailable = Boolean(selectedTime && dayEntry?.times.includes(selectedTime))

  const submitBooking = async () => {
    if (isSubmitting) return

    setIsSubmitting(true)
    setSubmitError('')

    try {
      const response = await fetch(GAS_API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({
          stylistId: selectedStylist.id,
          stylistName: selectedStylist.name,
          date: selectedDate,
          time: selectedTime,
          duration: selectedDuration,
          services: selectedServices
            .map(service => `${service.name}（${service.duration} 分鐘）`)
            .join('、'),
          name: customerInfo.name.trim(),
          phone: customerInfo.phone.trim(),
          email: customerInfo.email.trim(),
        }),
      })

      if (!response.ok) throw new Error('預約送出失敗')

      const result = await response.json()
      if (!result.ok) throw new Error(result.message || '預約送出失敗')

      setShowSuccessModal(true)
    } catch (error) {
      // 時段可能剛被訂走，回上一步時要看到最新狀態
      availability.reset()
      setSubmitError(error.message || '預約送出失敗，請稍後再試')
    } finally {
      setIsSubmitting(false)
    }
  }

  const getServiceDisabledReason = (service) => {
    const isSelected = selectedServices.some(s => s.id === service.id)
    if (isSelected) return ''

    const hasSameCategory = selectedServices.some(s => s.category === service.category)
    if (hasSameCategory) return '同一類別只能選取一項'

    if (selectedDuration + service.duration > MAX_DURATION) return `服務總時長不可超過 ${MAX_DURATION} 分鐘`

    return ''
  }

  const toggleService = (service) => {
    setSelectedTime(null)
    setSelectedServices(prev => {
      if (prev.some(s => s.id === service.id)) return prev.filter(s => s.id !== service.id)
      const duration = prev.reduce((acc, item) => acc + item.duration, 0)
      if (prev.some(item => item.category === service.category)) return prev
      if (duration + service.duration > MAX_DURATION) return prev
      return [...prev, service]
    })
  }

  const resetBooking = () => {
    setShowSuccessModal(false)
    setStep(1)
    setSelectedStylist(DEFAULT_STYLIST)
    setSelectedServices([])
    setSelectedDate(getDefaultDate())
    setSelectedTime(null)
    availability.reset()
    setCustomerInfo(EMPTY_CUSTOMER)
    setTouched({})
    setSubmitError('')
  }

  const renderHeading = (title, hint) => (
    <div className="step-heading">
      <h1 ref={headingRef} tabIndex={-1}>{title}</h1>
      {hint && <p>{hint}</p>}
    </div>
  )

  // Step 1: 療癒師與服務介紹
  const renderStep1 = () => (
    <>
      {STYLISTS.length > 1 && (
        <div className="stylist-list">
          {STYLISTS.map(stylist => (
            <button
              type="button"
              key={stylist.id}
              className="option stylist-option"
              aria-pressed={selectedStylist?.id === stylist.id}
              onClick={() => { setSelectedStylist(stylist); setSelectedTime(null) }}
            >
              <img src={stylist.image} alt="" />
              <span>
                <strong>{stylist.name}</strong>
                <small>{stylist.role}</small>
              </span>
            </button>
          ))}
        </div>
      )}

      <ul className="menu" aria-label="服務與價格">
        {Object.entries(SERVICES).map(([category, items]) => (
          <li key={category}>
            <Doodle name={category} />
            <div>
              <h2>{category}</h2>
              {items.map(item => (
                <p key={item.id}>
                  <span>{item.name}</span>
                  <span className="menu-time">{item.duration} 分</span>
                  <span className="menu-price">{formatPrice(item.price)}</span>
                </p>
              ))}
            </div>
          </li>
        ))}
      </ul>
    </>
  )

  // Step 2: 服務
  const renderStep2 = () => (
    <>
      {renderHeading('今天想做什麼？', `每一類可選一項，合計最多 ${MAX_DURATION} 分鐘。`)}
      {Object.entries(SERVICES).map(([category, items]) => (
        <section className="service-group" key={category}>
          <h2><Doodle name={category} />{category}</h2>
          <div className="service-list">
            {items.map(item => {
              const service = { ...item, category }
              const isSelected = selectedServices.some(s => s.id === service.id)
              const disabledReason = getServiceDisabledReason(service)
              return (
                <button
                  type="button"
                  key={service.id}
                  className="option service-option"
                  aria-pressed={isSelected}
                  disabled={Boolean(disabledReason)}
                  onClick={() => toggleService(service)}
                >
                  <span className="tick" aria-hidden="true">{isSelected && <Check size={16} strokeWidth={3} />}</span>
                  <span className="service-text">
                    <strong>{service.name}</strong>
                    <span className="duration"><Clock3 size={17} strokeWidth={2.2} aria-hidden="true" />{service.duration} 分鐘</span>
                    {disabledReason && <small>{disabledReason}</small>}
                  </span>
                  <span className="price">{formatPrice(service.price)}</span>
                </button>
              )
            })}
          </div>
        </section>
      ))}
    </>
  )

  // Step 3: 日期與時段
  const renderStep3 = () => {
    const dates = getBookingDates()
    const isLoading = !dayEntry
    const dayNotice = dayEntry && (dayEntry.error || (dayEntry.times.length === 0 && (dayEntry.message || '當天已無可預約時段')))
    const periods = [
      ['下午', BOOKING_TIMES.filter(t => t < '18:00')],
      ['晚上', BOOKING_TIMES.filter(t => t >= '18:00')],
    ]

    return (
      <>
        {renderHeading('哪天方便？', '開放預約明天起三週內的時段。')}
        <div className="calendar">
          {WEEKDAYS.map(day => <span className="weekday" key={day} aria-hidden="true">{day}</span>)}
          {dates.map((d, index) => {
            const dateKey = formatDateKey(d)
            const entry = availability.getEntry(dateKey)
            const isFull = Boolean(entry && !entry.error && entry.times.length === 0)
            const showMonth = index === 0 || d.getDate() === 1
            return (
              <button
                type="button"
                key={dateKey}
                className={`day ${isFull ? 'full' : ''}`}
                style={index === 0 ? { gridColumnStart: d.getDay() + 1 } : undefined}
                aria-pressed={selectedDate === dateKey}
                aria-label={`${formatDateLabel(dateKey)}${isFull ? '，無可預約時段' : ''}`}
                onClick={() => {
                  if (dateKey === selectedDate) return
                  setSelectedDate(dateKey)
                  setSelectedTime(null)
                }}
              >
                {showMonth && <small>{d.getMonth() + 1}月</small>}
                {d.getDate()}
              </button>
            )
          })}
        </div>

        <section className="times" aria-busy={isLoading}>
          <div className="times-heading">
            <h2>{formatDateLabel(selectedDate)}的時段</h2>
            <span className="times-status" role="status">{isLoading ? '查詢中…' : ''}</span>
          </div>
          {dayNotice && (
            <div className="notice">
              <p>{dayNotice}</p>
              <button type="button" className="text-button" onClick={availability.refresh}>
                <RotateCw size={16} aria-hidden="true" />重新查詢
              </button>
            </div>
          )}
          {!dayNotice && periods.map(([label, times]) => (
            <div className="period" key={label}>
              <h3>{label}</h3>
              <div className={`time-grid ${isLoading ? 'loading' : ''}`}>
                {times.map(t => (
                  <button
                    type="button"
                    key={t}
                    className="time"
                    disabled={!dayEntry?.times.includes(t)}
                    aria-pressed={selectedTime === t}
                    onClick={() => setSelectedTime(t)}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </section>
      </>
    )
  }

  // Step 4: 聯絡資料
  const renderField = (key, label, props) => {
    const error = touched[key] ? customerErrors[key] : ''
    return (
      <div className="field">
        <label htmlFor={`customer-${key}`}>{label}</label>
        <input
          id={`customer-${key}`}
          value={customerInfo[key]}
          onChange={e => setCustomerInfo({ ...customerInfo, [key]: e.target.value })}
          onBlur={e => { if (e.target.value) setTouched(prev => ({ ...prev, [key]: true })) }}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? `customer-${key}-error` : undefined}
          {...props}
        />
        {error && <p className="field-error" id={`customer-${key}-error`}>{error}</p>}
      </div>
    )
  }

  const renderStep4 = () => (
    <>
      {renderHeading('怎麼聯絡你？')}
      <form
        id="customer-form"
        noValidate
        onSubmit={e => {
          e.preventDefault()
          const firstError = Object.keys(customerErrors).find(key => customerErrors[key])
          if (!firstError) return handleNext()
          setTouched({ name: true, phone: true, email: true })
          document.getElementById(`customer-${firstError}`)?.focus()
        }}
      >
        {renderField('name', '姓名', { type: 'text', autoComplete: 'name', placeholder: '請輸入姓名' })}
        {renderField('phone', '電話號碼', { type: 'tel', autoComplete: 'tel', placeholder: '0912345678' })}
        {renderField('email', 'Email（選填）', { type: 'email', autoComplete: 'email', placeholder: 'example@gmail.com' })}
      </form>
    </>
  )

  // Step 5: 確認
  const renderConfirmRow = (label, targetStep, content) => (
    <div className="confirm-row">
      <dt>{label}</dt>
      <dd>{content}</dd>
      <button
        type="button"
        className="text-button"
        disabled={isSubmitting}
        aria-label={`修改${label}`}
        onClick={() => setStep(targetStep)}
      >
        修改
      </button>
    </div>
  )

  const renderStep5 = () => (
    <>
      {renderHeading('這樣對嗎？', '送出前再看一眼。')}
      <div className="receipt">
        <div className="receipt-when">
          <p>
            {formatDateLabel(selectedDate)}<br />
            {selectedTime}–{addMinutes(selectedTime, selectedDuration)}
          </p>
          <button type="button" className="text-button" disabled={isSubmitting} aria-label="修改時間" onClick={() => setStep(3)}>
            修改
          </button>
        </div>
        <dl>
          {renderConfirmRow('服務', 2, (
            <ul className="lines">
              {selectedServices.map(s => (
                <li key={s.id}>
                  <span>{s.name}<small>{s.duration} 分鐘</small></span>
                  <span className="price">{formatPrice(s.price)}</span>
                </li>
              ))}
            </ul>
          ))}
          {renderConfirmRow('聯絡人', 4, (
            <>
              {customerInfo.name}<br />
              {customerInfo.phone}<br />
              {customerInfo.email || <small>Email 未填寫</small>}
            </>
          ))}
        </dl>
        <p className="receipt-total"><span>總計</span><strong>{formatPrice(totalPrice)}</strong></p>
      </div>
      <section className="policy" aria-labelledby="policy-title">
        <h2 id="policy-title">{CANCELLATION_PAGE.title}</h2>
        <ul className="bullets">{CANCELLATION_PAGE.summary.map(item => <li key={item}>{item}</li>)}</ul>
        <a href={`#${CANCELLATION_PAGE.id}`} onClick={e => { if (isSubmitting) e.preventDefault() }}>看完整取消規則</a>
      </section>
      <p className="fine-print">
        按下確認預約後，系統將發送 Line 通知給您，並由{selectedStylist?.name}為您確認最終時段。
      </p>
      {submitError && <p className="notice" role="alert">{submitError}</p>}
    </>
  )

  const isNextDisabled =
    (step === 1 && !selectedStylist) ||
    (step === 2 && selectedServices.length === 0) ||
    (step === 3 && !isTimeAvailable)

  const nextLabel = step === 1 ? '開始預約' : '下一步'
  const heroStylist = selectedStylist || STYLISTS[0]

  if (infoPage) {
    return (
      <div className="info-app">
        <header className="topbar"><BrandRow currentId={infoPage.id} /></header>
        <InfoPage
          page={infoPage}
          portrait={<Portrait stylist={heroStylist} />}
          bookingLabel={step > 1 ? '回到剛才的預約' : '開始預約'}
        />
      </div>
    )
  }

  return (
    <div className={`app ${step === 1 ? 'is-welcome' : ''}`}>
      <header className="topbar" inert={showSuccessModal}>
        <BrandRow currentId={BOOKING_PAGE.id} disabled={isSubmitting} onHome={() => !isSubmitting && setStep(1)} />
        <nav className="stepper" aria-label="預約進度">
          <ol>
            {STEPS.map((label, index) => {
              const num = index + 1
              return (
                <li key={label} className={step > num ? 'done' : ''} aria-current={step === num ? 'step' : undefined}>
                  <button type="button" disabled={step <= num || isSubmitting} onClick={() => setStep(num)}>
                    <span className="dot">{step > num ? <Check size={14} strokeWidth={3} aria-label="已完成" /> : num}</span>
                    {label}
                  </button>
                </li>
              )
            })}
          </ol>
        </nav>
      </header>

      <div className="scene">
        {step === 1 && (
          <div className="welcome">
            <h1 ref={headingRef} tabIndex={-1}>
              {STYLISTS.length === 1
                ? <><span>跟{heroStylist.name}</span><span>約個時間</span></>
                : '想找哪位療癒師？'}
            </h1>
            {heroStylist.skills ? (
              <ul className="skills">
                {heroStylist.skills.map(({ label, doodle }) => (
                  <li key={label}><Doodle name={doodle} /><span>{label}</span></li>
                ))}
              </ul>
            ) : <p>{heroStylist.role}</p>}
          </div>
        )}
        {step > 1 && (
          <aside className="ticket">
            <h2>你的預約</h2>
            {selectedServices.length === 0 ? (
              <p className="ticket-empty">選好的服務會列在這裡</p>
            ) : (
              <>
                <ul className="lines">
                  {selectedServices.map(s => (
                    <li key={s.id}><span>{s.name}</span><span className="price">{formatPrice(s.price)}</span></li>
                  ))}
                </ul>
                {selectedTime && (
                  <p className="ticket-when">
                    {formatDateLabel(selectedDate)} {selectedTime}–{addMinutes(selectedTime, selectedDuration)}
                  </p>
                )}
                <p className="ticket-total">
                  <span>共 {selectedDuration} 分鐘</span><strong>{formatPrice(totalPrice)}</strong>
                </p>
              </>
            )}
          </aside>
        )}
        <Portrait stylist={heroStylist} />
      </div>

      <div className="panel" inert={showSuccessModal}>
        <main className="step" key={step}>
          {step === 1 && renderStep1()}
          {step === 2 && renderStep2()}
          {step === 3 && renderStep3()}
          {step === 4 && renderStep4()}
          {step === 5 && renderStep5()}
        </main>

        <div className="actions">
          {step > 1 && step < 5 && selectedServices.length > 0 && (
            <p className="actions-summary">
              <span className="summary-text">
                {selectedTime && <b>{formatDateLabel(selectedDate)}{selectedTime}</b>}
                <span className="duration"><Clock3 size={17} strokeWidth={2.2} aria-hidden="true" />{selectedDuration} 分鐘</span>
              </span>
              <strong>{formatPrice(totalPrice)}</strong>
            </p>
          )}
          {step > 1 && (
            <button type="button" className="btn btn-back" onClick={handlePrev} disabled={isSubmitting}>
              <ArrowLeft size={18} aria-hidden="true" />上一步
            </button>
          )}
          {step === 5 ? (
            <button key="submit" type="button" className="btn btn-main" onClick={submitBooking} disabled={isSubmitting}>
              {isSubmitting ? '預約送出中…' : '確認預約'}
            </button>
          ) : step === 4 ? (
            <button key="form" type="submit" form="customer-form" className="btn btn-main">
              {nextLabel}<ArrowRight size={18} aria-hidden="true" />
            </button>
          ) : (
            <button key="next" type="button" className="btn btn-main" onClick={handleNext} disabled={isNextDisabled}>
              {nextLabel}<ArrowRight size={18} aria-hidden="true" />
            </button>
          )}
        </div>
      </div>

      {showSuccessModal && (
        <div className="overlay">
          <div className="success" role="dialog" aria-modal="true" aria-labelledby="success-title">
            <div className="portrait"><img src={heroStylist.image} alt="" /></div>
            <h2 id="success-title">預約送出！</h2>
            <p className="success-when">{formatDateLabel(selectedDate)} {selectedTime}</p>
            <p>我們會透過 Line 傳送是否預約成功，請留意您的訊息。</p>
            <button type="button" ref={doneRef} className="btn btn-main" onClick={resetBooking}>完成</button>
          </div>
        </div>
      )}
    </div>
  )
}

export default App
