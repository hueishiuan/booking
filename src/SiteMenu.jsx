import { useEffect, useRef } from 'react'
import { Menu, X } from 'lucide-react'
import { BOOKING_PAGE, INFO_PAGES } from './siteInfo'

// 用原生 <dialog>：Esc 關閉、焦點鎖定都由瀏覽器處理
export function SiteMenu({ currentId, disabled }) {
  const dialogRef = useRef(null)
  const close = () => dialogRef.current?.close()

  useEffect(() => {
    dialogRef.current?.close()
  }, [currentId])

  return (
    <>
      <button
        type="button"
        className="menu-button"
        aria-label="開啟選單"
        aria-haspopup="dialog"
        disabled={disabled}
        onClick={() => dialogRef.current?.showModal()}
      >
        <Menu size={26} aria-hidden="true" />
      </button>
      <dialog
        ref={dialogRef}
        className="drawer"
        aria-label="網站選單"
        onClick={e => { if (e.target === e.currentTarget) close() }}
      >
        <div className="drawer-inner">
          <button type="button" className="menu-button" aria-label="關閉選單" onClick={close}>
            <X size={26} aria-hidden="true" />
          </button>
          <nav aria-label="網站選單">
            <ul>
              {[BOOKING_PAGE, ...INFO_PAGES].map(({ id, title }) => (
                <li key={id}>
                  <a href={`#${id}`} aria-current={currentId === id ? 'page' : undefined} onClick={close}>{title}</a>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </dialog>
    </>
  )
}
