import { useEffect, useRef, useState } from 'react';

/**
 * Flytter fokus til elementet med en bestemt `data-focus-key` (focusKeys.js)
 * etter neste tegning. Brukes når knappen man trykket på, forsvinner eller blir
 * grå. Uten dette havner fokus øverst på siden.
 *
 * Målet settes som et nytt objekt hver gang, så effekten kjører også når det er
 * samme mål som sist.
 */
export function useFocusKey() {
    const root = useRef(null);
    const [target, setTarget] = useState(null);

    useEffect(() => {
        if (!target || !root.current) {
            return;
        }
        const nodes = root.current.querySelectorAll('[data-focus-key]');
        for (let i = 0; i < nodes.length; i += 1) {
            if (nodes[i].getAttribute('data-focus-key') === target.key) {
                nodes[i].focus();
                return;
            }
        }
    }, [target]);

    return { root, focusOn: (key) => setTarget({ key }) };
}
