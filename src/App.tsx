import React, { useCallback, useEffect, useRef, useState } from 'react';
import { mountNileGame } from './game/nile.js';
import type { NileApi, NileHud, NileOver } from './game/nile.js';

const AR = '٠١٢٣٤٥٦٧٨٩';
const ar = (n: number) => String(Math.max(0, Math.round(n))).replace(/[0-9]/g, (d) => AR[+d]);

function Ankh({ lost }: { lost?: boolean }) {
    return (
        <svg className={'nl-ankh' + (lost ? ' is-lost' : '')} viewBox="0 0 24 34" aria-hidden="true">
            <path d="M12 12.5v19" />
            <path d="M3.6 20.4h16.8" />
            <ellipse cx="12" cy="6.4" rx="5.1" ry="6.1" />
        </svg>
    );
}

export function App() {
    const rootRef = useRef<HTMLDivElement | null>(null);
    const stageRef = useRef<HTMLDivElement | null>(null);
    const apiRef = useRef<NileApi | null>(null);
    const [state, setState] = useState<'start' | 'play' | 'over'>('start');
    const [hud, setHud] = useState<NileHud>({ score: 0, dist: 0, lives: 3 });
    const [over, setOver] = useState<NileOver>({ score: 0, dist: 0, best: 0, isBest: false });
    const [muted, setMuted] = useState(false);

    /* size the stage to the phone screen without overflowing it */
    useEffect(() => {
        const fit = () => {
            const el = rootRef.current;
            if (!el) return;
            const vw = Math.min(window.innerWidth || 390, 560);
            const screenH = (window.screen && (window.screen as Screen).availHeight) || 0;
            const viewH = window.innerHeight || 0;
            const fitH = viewH ? Math.min(screenH || viewH, viewH) : screenH;
            const maxH = fitH ? Math.max(560, fitH - 8) : 820;
            const h = Math.max(560, Math.min(Math.round(vw * 2.15), maxH, 940));
            el.style.setProperty('--nl-w', Math.round(vw) + 'px');
            el.style.setProperty('--nl-h', h + 'px');
        };
        fit();
        window.addEventListener('resize', fit);
        window.addEventListener('orientationchange', fit);
        return () => {
            window.removeEventListener('resize', fit);
            window.removeEventListener('orientationchange', fit);
        };
    }, []);

    useEffect(() => {
        if (!stageRef.current) return;
        const api = mountNileGame(stageRef.current, {
            onState: (s, payload) => {
                setState(s as 'start' | 'play' | 'over');
                if (payload) setOver(payload);
            },
            onHud: (h) => setHud(h),
            onMute: (m) => setMuted(m),
        });
        apiRef.current = api;
        return () => { api.destroy(); apiRef.current = null; };
    }, []);

    const start = useCallback(() => {
        apiRef.current?.start();
        setState('play');
    }, []);
    const toggleMute = useCallback(() => {
        const m = apiRef.current?.toggleMute();
        if (typeof m === 'boolean') setMuted(m);
    }, []);

    return (
        <div className="nl-root" dir="rtl" lang="ar" ref={rootRef}>
            <div className="nl-stage" ref={stageRef}>
                <canvas className="nl-canvas" data-canvas aria-label="نهر النيل: قارب بين التماسيح والجزر" />

                <div className={'nl-hud' + (state === 'play' ? '' : ' is-idle')}>
                    <div className="nl-lives" aria-label="القلوب">
                        {[0, 1, 2, 3, 4].map((i) => (
                            <Ankh key={i} lost={i >= hud.lives} />
                        ))}
                    </div>
                    <div className="nl-cartouche">
                        <span className="nl-cartouche-label">النقاط</span>
                        <span className="nl-cartouche-value">{ar(hud.score)}</span>
                    </div>
                    <div className="nl-dist">
                        <span className="nl-dist-value">{ar(hud.dist)}</span>
                        <span className="nl-dist-label">متر</span>
                    </div>
                </div>

                <button className={'nl-mute' + (muted ? ' is-muted' : '')} type="button" onClick={toggleMute} aria-pressed={muted} aria-label={muted ? 'شغّل الموسيقى' : 'اقفل الموسيقى'}>
                    <svg viewBox="0 0 24 24" aria-hidden="true">
                        <path d="M11 5 6 9H3v6h3l5 4V5z" />
                        <path className="nl-wave" d="M15.5 8.6a5 5 0 0 1 0 6.8M18.2 6a8.5 8.5 0 0 1 0 12" />
                        <path className="nl-cross" d="M16 9l5 6M21 9l-5 6" />
                    </svg>
                </button>

                {state === 'start' && (
                    <div className="nl-screen">
                        <div className="nl-panel">
                            <p className="nl-eyebrow">نهر النيل · ١٣٠٠ قبل الميلاد</p>
                            <h1 className="nl-title">قارب النيل</h1>
                            <p className="nl-lead">قارب بَرْدي بيشق النهر مع غروب الشمس. عدّي التماسيح وأفراس النهر والجزر، ولمّ اللوتس ومفاتيح الحياة.</p>
                            <button className="nl-cta" type="button" onClick={start}>يلا نبدأ</button>
                            <div className="nl-hints">
                                <span className="nl-hint">
                                    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 11.5V5.6a1.6 1.6 0 0 1 3.2 0v5.2m0-1.4a1.6 1.6 0 0 1 3.2 0v2m0-.6a1.6 1.6 0 0 1 3.2 0v5.3a5 5 0 0 1-5 5h-1.6a5 5 0 0 1-3.8-1.8l-3-3.7a1.7 1.7 0 0 1 2.4-2.4l1.4 1.2" /></svg>
                                    المس الشاشة وانت ماشي
                                </span>
                                <span className="nl-hint">
                                    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h7M8 8l-4 4 4 4" /><path d="M20 12h-7M16 8l4 4-4 4" /></svg>
                                    المس يمين الشاشة تمشي يمين، وشمالها تمشي شمال
                                </span>
                            </div>
                            <p className="nl-best">أحسن نتيجة <b>{ar(over.best)}</b></p>
                        </div>
                    </div>
                )}

                {state === 'over' && (
                    <div className="nl-screen">
                        <div className="nl-panel">
                            <p className="nl-eyebrow">انتهت الرحلة</p>
                            <h2 className="nl-title nl-title--over">غرق القارب</h2>
                            <dl className="nl-stats">
                                <div><dt>النقاط</dt><dd>{ar(over.score)}</dd></div>
                                <div><dt>المسافة</dt><dd>{ar(over.dist)} م</dd></div>
                                <div><dt>الأفضل</dt><dd>{ar(over.best)}</dd></div>
                            </dl>
                            {over.isBest && <p className="nl-record">أحسن نتيجة لحد دلوقتي</p>}
                            <button className="nl-cta" type="button" onClick={start}>تاني</button>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
