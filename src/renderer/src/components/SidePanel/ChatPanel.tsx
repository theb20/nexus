import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { useChatStore } from '../../state/chatStore'

const BOTTOM_THRESHOLD_PX = 80

export function ChatPanel() {
  const entries = useChatStore((s) => s.entries)
  const isStreaming = useChatStore((s) => s.isStreaming)
  const error = useChatStore((s) => s.error)
  const send = useChatStore((s) => s.send)
  const [input, setInput] = useState('')
  const [isAtBottom, setIsAtBottom] = useState(true)

  const messagesRef = useRef<HTMLDivElement>(null)
  // Mirrors isAtBottom for use inside the entries-driven scroll effect,
  // which must read the latest value without depending on it (that would
  // re-run and re-scroll every time it changes from user scrolling).
  const isAtBottomRef = useRef(true)

  useEffect(() => {
    const el = messagesRef.current
    if (!el) return
    const onScroll = (): void => {
      const atBottom = el.scrollHeight - el.scrollTop - el.clientHeight < BOTTOM_THRESHOLD_PX
      isAtBottomRef.current = atBottom
      setIsAtBottom(atBottom)
    }
    el.addEventListener('scroll', onScroll)
    return () => el.removeEventListener('scroll', onScroll)
  }, [])

  useEffect(() => {
    const el = messagesRef.current
    if (!el || !isAtBottomRef.current) return
    // Instant, not smooth: this fires on every streamed chunk, and
    // animating each tiny step would fight the content growth instead of
    // reading as fluid.
    el.scrollTop = el.scrollHeight
  }, [entries])

  const scrollToBottom = (behavior: ScrollBehavior): void => {
    const el = messagesRef.current
    if (!el) return
    el.scrollTo({ top: el.scrollHeight, behavior })
    isAtBottomRef.current = true
    setIsAtBottom(true)
  }

  const submit = (e?: FormEvent): void => {
    e?.preventDefault()
    const text = input.trim()
    if (!text || isStreaming) return
    setInput('')
    send(text)
    // The user just acted - snap back to following the conversation even
    // if they'd scrolled up to read earlier history.
    requestAnimationFrame(() => scrollToBottom('smooth'))
  }

  return (
    <div className="chatpanel">
      <div className="chatpanel__messages" ref={messagesRef}>
        {entries.length === 0 && (
          <p className="chatpanel__empty">
            Posez une question ou décrivez le poste pour lequel vous voulez de l&apos;aide. Nexus
            peut naviguer, lire la page et remplir des champs pour vous.
          </p>
        )}
        {entries.map((entry, i) => {
          if (entry.kind === 'action') {
            return (
              <div key={i} className="chatpanel__action">
                🔧 {entry.label}
              </div>
            )
          }
          const isLast = i === entries.length - 1
          return (
            <div key={i} className={`chatpanel__message chatpanel__message--${entry.role}`}>
              {entry.content || (isStreaming && isLast ? '…' : '')}
            </div>
          )
        })}
        {error && <div className="chatpanel__error">{error}</div>}
      </div>
      {!isAtBottom && (
        <button
          type="button"
          className="chatpanel__scrolldown"
          onClick={() => scrollToBottom('smooth')}
        >
          ↓ Derniers messages
        </button>
      )}
      <form className="chatpanel__composer" onSubmit={submit}>
        <textarea
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={(e: KeyboardEvent<HTMLTextAreaElement>) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault()
              submit()
            }
          }}
          placeholder="Poser une question à l'assistant…"
          rows={2}
        />
        <button type="submit" disabled={isStreaming}>
          Envoyer
        </button>
      </form>
    </div>
  )
}
