'use client';

import { useState, useRef, useEffect, useCallback, type FormEvent } from 'react';
import { ArrowUp, X, ChevronRight } from 'lucide-react';
import { useWorkspace } from './workspaceStore';
import { resolveByISO3 } from '@/lib/countryRegistry';
import { track } from '@/lib/analytics';

/**
 * Ask · the natural-language assistant.
 *
 * A ROADMAP-branded glyph anchored bottom-left opens a chat. Questions are
 * answered from /api/ask, where the model is a language layer over the
 * platform's own sourced data (no tools, temperature 0, grounded JSON, and
 * server-side guards that withhold an answer the table cannot account for).
 * The thread keeps context so follow-ups work, and each answer lights its
 * countries on the globe. Public users can ask without account sign-in; the server route still rate-limits requests.
 *
 * Every answer that resolves to countries carries a button to the sourced
 * dossier behind it. The flag chips alone did not read as a way through.
 */

interface Match { iso3: string; name: string; iso2: string }
interface Msg { role: 'user' | 'assistant'; text: string; matches?: Match[] }

const EXAMPLES = [
    'Which countries have a national space law and allow full foreign ownership?',
    'Who has flown astronauts but has no sovereign launch capability?',
    'List the African countries that signed the Artemis Accords.',
];

export default function AskLauncher() {
    const { select, setAskHighlight } = useWorkspace();
    const [open, setOpen] = useState(false);
    const [q, setQ] = useState('');
    const [messages, setMessages] = useState<Msg[]>([]);
    const [pending, setPending] = useState(false);
    const [err, setErr] = useState<'none' | 'not-configured' | 'unavailable'>('none');
    const rootRef = useRef<HTMLDivElement>(null);
    const inputRef = useRef<HTMLInputElement>(null);
    const threadRef = useRef<HTMLDivElement>(null);

    const close = useCallback(() => { setOpen(false); setAskHighlight([]); }, [setAskHighlight]);

    useEffect(() => {
        if (!open) return;
        const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
        const onDown = (e: PointerEvent) => {
            if (rootRef.current && e.target instanceof Node && !rootRef.current.contains(e.target)) close();
        };
        window.addEventListener('keydown', onKey);
        window.addEventListener('pointerdown', onDown);
        const t = window.setTimeout(() => inputRef.current?.focus(), 60);
        return () => {
            window.removeEventListener('keydown', onKey);
            window.removeEventListener('pointerdown', onDown);
            window.clearTimeout(t);
        };
    }, [open, close]);

    /* Keep the thread pinned to the latest message. */
    useEffect(() => {
        threadRef.current?.scrollTo({ top: threadRef.current.scrollHeight, behavior: 'smooth' });
    }, [messages, pending]);

    const ask = async (question: string) => {
        const query = question.trim();
        if (!query || pending) return;
        setErr('none');
        setQ('');
        const history = messages.map(m => ({ role: m.role, text: m.text }));
        setMessages(prev => [...prev, { role: 'user', text: query }]);
        setPending(true);
        track('tracker_search', { q: query.slice(0, 60) });
        try {
            const r = await fetch('/api/ask', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ question: query, history }),
            });
            const d = await r.json();
            if (d?.status === 'ok') {
                const matches: Match[] = (d.iso3s as string[]).map(iso3 => {
                    const reg = resolveByISO3(iso3);
                    return { iso3, name: reg?.name ?? iso3, iso2: (reg?.iso2 ?? '').toLowerCase() };
                });
                setMessages(prev => [...prev, { role: 'assistant', text: String(d.answer), matches }]);
                setAskHighlight(matches.map(m => m.iso3));
            } else if (d?.status === 'not-configured') {
                setErr('not-configured');
            } else {
                setErr('unavailable');
            }
        } catch {
            setErr('unavailable');
        } finally {
            setPending(false);
        }
    };

    const onSubmit = (e: FormEvent) => { e.preventDefault(); ask(q); };
    const openCountry = (m: Match) => { select({ type: 'country', iso3: m.iso3, name: m.name }); close(); };

    /**
     * The dossier route out of an answer.
     *
     * The country chips have always been there and they read as decoration
     * rather than as a way through: a row of flags under a sentence does not
     * announce that each one opens a sourced dossier. One labelled button
     * does. It opens the dossier when the answer is about a single country,
     * and puts the whole set on the globe when it is about several, which is
     * the only sensible destination for twelve countries at once.
     */
    const openDossier = (matches: Match[]) => {
        if (matches.length === 1) { openCountry(matches[0]); return; }
        setAskHighlight(matches.map(m => m.iso3));
        close();
    };

    const Logo = ({ size }: { size: number }) => (
        <span className="ais-mark ws-ask-logo" style={{ width: size, height: size }} aria-hidden />
    );

    return (
        <div className="ws-ask" ref={rootRef} data-open={open || undefined}>
            {open && (
                <div className="ws-ask-panel" role="dialog" aria-label="Ask the data">
                    <div className="ws-ask-head">
                        <span className="ws-ask-eyebrow"><Logo size={14} /> Ask the data</span>
                        <button type="button" className="ws-ask-close" onClick={close} aria-label="Close">
                            <X size={14} strokeWidth={2.2} />
                        </button>
                    </div>
                    <>
                            <div className="ws-ask-thread" ref={threadRef} aria-live="polite">
                                {messages.length === 0 && err === 'none' && (
                                    <div className="ws-ask-examples">
                                        <p className="ws-ask-hint">Answers come only from the platform&apos;s sourced data, never the open web. Ask follow ups freely.</p>
                                        {EXAMPLES.map(ex => (
                                            <button key={ex} type="button" className="ws-ask-example" onClick={() => ask(ex)}>{ex}</button>
                                        ))}
                                    </div>
                                )}
                                {messages.map((m, i) => (
                                    m.role === 'user' ? (
                                        <div key={i} className="ws-ask-msg ws-ask-msg-user">{m.text}</div>
                                    ) : (
                                        <div key={i} className="ws-ask-msg ws-ask-msg-bot">
                                            <p className="ws-ask-answer">{m.text}</p>
                                            {/* The way through to the sourced data, stated
                                                rather than implied. Only rendered when the
                                                answer actually resolved to countries, so it
                                                never promises a dossier that is not there. */}
                                            {m.matches && m.matches.length > 0 && (
                                                <button
                                                    type="button"
                                                    className="ws-ask-dossier"
                                                    onClick={() => openDossier(m.matches!)}
                                                >
                                                    {m.matches.length === 1
                                                        ? `Open the ${m.matches[0].name} dossier`
                                                        : `Show these ${m.matches.length} countries on the globe`}
                                                    <ChevronRight size={14} strokeWidth={2.2} aria-hidden />
                                                </button>
                                            )}
                                            {m.matches && m.matches.length > 1 && (
                                                <div className="ws-ask-matches">
                                                    {m.matches.map(mt => (
                                                        <button key={mt.iso3} type="button" className="ws-ask-chip"
                                                            onClick={() => openCountry(mt)} title={`Open ${mt.name}`}>
                                                            {mt.iso2
                                                                ? <img className="ws-ask-flag" src={`https://flagcdn.com/w20/${mt.iso2}.png`} srcSet={`https://flagcdn.com/w40/${mt.iso2}.png 2x`} alt="" loading="lazy" decoding="async" />
                                                                : <span className="ws-ask-flag" />}
                                                            {mt.name}
                                                        </button>
                                                    ))}
                                                </div>
                                            )}
                                        </div>
                                    )
                                ))}
                                {pending && (
                                    <div className="ws-ask-msg ws-ask-msg-bot ws-ask-typing" aria-label="Thinking">
                                        <span /><span /><span />
                                    </div>
                                )}
                                {/* Provider-neutral · the server answers through
                                    DeepSeek now, and naming a vendor here meant
                                    the message went stale the moment that
                                    changed. */}
                                {err === 'not-configured' && <p className="ws-ask-note">Ask is not switched on yet · no model key is set on this server.</p>}
                                {err === 'unavailable' && <p className="ws-ask-note">Could not answer that just now · please try again.</p>}
                            </div>

                            <form className="ws-ask-form" onSubmit={onSubmit}>
                                <input
                                    ref={inputRef}
                                    className="ws-ask-input"
                                    type="text"
                                    value={q}
                                    onChange={e => setQ(e.target.value)}
                                    placeholder={messages.length ? 'Ask a follow up…' : 'Ask about any country’s space programme…'}
                                    aria-label="Ask a question about the data"
                                    maxLength={300}
                                />
                                <button type="submit" className="ws-ask-send" disabled={!q.trim() || pending} aria-label="Ask">
                                    <ArrowUp size={15} strokeWidth={2.4} />
                                </button>
                            </form>
                    </>
                </div>
            )}

            <button
                type="button"
                className="ws-ask-launch"
                onClick={() => (open ? close() : setOpen(true))}
                aria-label="Ask the data"
                title="Ask the data in plain English"
            >
                <Logo size={26} />
                <span className="ws-ask-launch-txt">Ask</span>
            </button>
        </div>
    );
}
