/**
 * Adapted for Project Agent from the user-provided Corbel dashboard by Code and Chill.
 * Original: https://codeandchill.store/templates/corbel
 * 흑백 테마, 숫자 전환, 둥근 탭과 패널을 프로젝트 관리 화면에 맞게 구성한다.
 */
import { createContext, useContext, useEffect, useRef, useState } from 'react';
import type { ReactNode, ButtonHTMLAttributes } from 'react';
import { animate, motion, useReducedMotion } from 'motion/react';
import { X } from 'lucide-react';

export const NoticeContext = createContext({ message: '', dismiss: () => {} });

export function Count({ value }: { value: number }) {
  const [display, setDisplay] = useState(value);
  const previous = useRef(value);
  const reduce = useReducedMotion();
  useEffect(() => {
    const start = previous.current; previous.current = value;
    if (reduce) { setDisplay(value); return; }
    const controls = animate(start, value, { duration: .65, ease: [.16, 1, .3, 1], onUpdate: n => setDisplay(Math.round(n)) });
    return () => controls.stop();
  }, [value, reduce]);
  return <>{display.toLocaleString('ko-KR')}</>;
}
export function Button({ children, className = '', variant = 'secondary', ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' | 'ghost' | 'danger' }) {
  return <button type="button" className={`button button-${variant} ${className}`} {...props}>{children}</button>;
}
export function PillTabs({ value, onChange, items, label }: { value: string; onChange: (value: string) => void; items: { id: string; label: string; count?: number }[]; label: string }) {
  return <div className="pill-tabs" role="group" aria-label={label}>{items.map(item =>
    <button key={item.id} type="button" aria-pressed={value === item.id} className={value === item.id ? 'selected' : ''} onClick={() => onChange(item.id)}>
      {value === item.id && <motion.span layoutId={label} className="pill-indicator" transition={{ duration: .3, ease: [.22, 1, .36, 1] }} />}
      <span>{item.label}{item.count !== undefined && <small>{item.count}</small>}</span>
    </button>)}</div>;
}
// 기본 dialog가 키보드 초점 이동과 배경 클릭 차단을 담당한다.
export function Modal({ title, eyebrow, children, onClose, wide = false }: { title: string; eyebrow?: string; children: ReactNode; onClose: () => void; wide?: boolean }) {
  const ref = useRef<HTMLDialogElement>(null); const notice = useContext(NoticeContext);
  useEffect(() => { const el = ref.current!; el.showModal(); return () => el.close(); }, []);
  return <dialog ref={ref} className={`modal ${wide ? 'modal-wide' : ''}`} aria-labelledby="modal-title" onCancel={e => { e.preventDefault(); onClose(); }}>
    <div className="modal-heading"><div>{eyebrow && <p className="eyebrow">{eyebrow}</p>}<h2 id="modal-title">{title}</h2></div><Button className="icon-button" onClick={onClose} aria-label="창 닫기"><X size={20} /></Button></div>
    {children}
    {notice.message && <div className="modal-notice" role="status"><span>{notice.message}</span><button type="button" aria-label="안내 닫기" onClick={notice.dismiss}><X size={16} /></button></div>}
  </dialog>;
}
