import { useEffect, useRef, useState } from 'react';

import HealthBadge from './HealthBadge';
import ProgressBar from './ProgressBar';
import { advance } from './rotation.mjs';
import { statuspageView } from '../statuspage/statuspageView';

/** Så mange meldinger får plass under hverandre i stripa. */
const PER_VIEW = 2;
const VIEW_DURATION = 15000;
const TICK = 100;

/** Merket for hver tilstand uten meldinger. Bare `clear` er grønn. */
const STATE_BADGES = { clear: 'up', checking: 'checking', noContact: 'unreachable', missing: 'unknown' };
const SEVERITY_BADGES = { down: 'down', warning: 'unreachable', maintenance: 'maintenance' };

/**
 * Driftsmeldingene fra status.entur.org i bunnstripa.
 *
 * Henter ingenting selv: `data` kommer fra pollingen i `App`. Er det flere
 * meldinger enn det er plass til, veksler stripa mellom dem som værstripa.
 */
function StatuspageStripe({ components, data, now, palette }) {
    const { state, text, messages } = statuspageView({ data, components, now });
    const count = Math.ceil(messages.length / PER_VIEW);
    const { index, progress } = useRotation(count);
    const shown = messages.slice(index * PER_VIEW, (index + 1) * PER_VIEW);

    return (
        <div style={{ display: 'flex', flexDirection: 'column', width: '100%', height: '100%', boxSizing: 'border-box', color: palette.text }}>
            {count > 1 && <ProgressBar progress={progress} palette={palette} />}
            <div style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: '14px', padding: '0 2.5rem' }}>
                {state === 'messages'
                    ? shown.map((message) => (
                        <Row
                            key={message.id}
                            badge={SEVERITY_BADGES[message.severity]}
                            title={message.title}
                            detail={message.detail}
                            large={shown.length === 1 && count === 1}
                            palette={palette}
                        />
                    ))
                    : <Row badge={STATE_BADGES[state]} title={text} large palette={palette} />}
            </div>
        </div>
    );
}

/**
 * Er meldingen alene, får den mer plass. Er det flere, må tittelen holde seg på
 * én linje. Tittelen er det viktigste, så den beholder størrelsen og kappes.
 */
function Row({ badge, title, detail, large, palette }) {
    return (
        <div style={{ display: 'flex', alignItems: 'center', gap: large ? '1.5rem' : '1rem', minWidth: 0 }}>
            <HealthBadge state={badge} size={large ? 72 : 52} ringColor={palette.text} />
            <div style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: '4px' }}>
                <span style={{ ...clamp(large ? 2 : 1), fontSize: large ? '30px' : '26px', fontWeight: 700, lineHeight: 1.2 }}>{title}</span>
                {detail && <span style={{ ...clamp(1), fontSize: large ? '24px' : '21px', lineHeight: 1.25 }}>{detail}</span>}
            </div>
        </div>
    );
}

/** Kapper teksten med «…» etter så mange linjer. */
function clamp(lines) {
    return { display: '-webkit-box', WebkitBoxOrient: 'vertical', WebkitLineClamp: lines, overflow: 'hidden', overflowWrap: 'anywhere' };
}

/** Hvilken visning som står, og hvor langt den har kommet. */
function useRotation(count) {
    const [state, setState] = useState({ elapsed: 0, index: 0 });
    const stateRef = useRef(state);

    useEffect(() => {
        const id = setInterval(() => {
            const next = advance(stateRef.current, { tick: TICK, duration: VIEW_DURATION, count });
            // `advance` gir et nytt objekt hver gang, også når den står stille.
            if (next.elapsed === stateRef.current.elapsed && next.index === stateRef.current.index) {
                return;
            }
            stateRef.current = next;
            setState(next);
        }, TICK);
        return () => clearInterval(id);
    }, [count]);

    // Lista kan ha krympet siden forrige tick.
    return state.index < count
        ? { index: state.index, progress: state.elapsed / VIEW_DURATION }
        : { index: 0, progress: 0 };
}

export default StatuspageStripe;
