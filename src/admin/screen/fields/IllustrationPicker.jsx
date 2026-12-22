import { useMemo, useRef, useState } from 'react';
import { TextField } from '@entur/form';
import { Heading5, Paragraph } from '@entur/typography';

import { filterIllustrations, groupHeadingId } from './illustrationFilter';
import { ILLUSTRATIONS, illustrationSrc } from '../../../illustrations/illustrations';

/** Miniatyrene er 72 px, store nok til å kjenne igjen motivet. */
const THUMBNAIL_SIZE = 72;

/**
 * Velger for illustrasjonen på tekstsiden: hele katalogen fra Linje, gruppert
 * etter kategori, med søk og valget «Ingen».
 *
 * Miniatyrene står ikke i DOM-en før velgeren åpnes, og har `loading="lazy"`,
 * så admin laster ikke 66 bilder for å vise en tekstside. Lyse varianter
 * vises, siden admin har lys bakgrunn.
 *
 * Her er bildet selve innholdet i knappen, så det har navnet som `alt`.
 * Når et valg er gjort, lukkes velgeren og fokus går tilbake til knappen som
 * åpnet den. Ellers ville fokus forsvunnet med knappen man trykket på.
 */
function IllustrationPicker({ value, onChange }) {
    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState('');
    const toggle = useRef(null);
    const groups = useMemo(() => (open ? filterIllustrations(query) : []), [open, query]);
    const selected = value ? ILLUSTRATIONS.find((item) => item.id === value) : null;

    function close() {
        setOpen(false);
        setQuery('');
        if (toggle.current) {
            toggle.current.focus();
        }
    }

    function choose(id) {
        onChange(id);
        close();
    }

    return (
        <div className="illustration-picker">
            <span className="illustration-picker__label">Illustrasjon</span>
            <button
                ref={toggle}
                type="button"
                className="illustration-picker__toggle"
                aria-expanded={open}
                onClick={() => (open ? close() : setOpen(true))}
            >
                <span className="illustration-picker__current">
                    {selected
                        ? <img src={illustrationSrc(selected.id, 'light')} alt="" width={THUMBNAIL_SIZE} height={THUMBNAIL_SIZE} />
                        : 'Ingen'}
                </span>
                <span>
                    Velg illustrasjon
                    <span className="visually-hidden">. Valgt: {selected ? selected.name : 'ingen'}.</span>
                </span>
            </button>

            {open && (
                <div
                    className="illustration-picker__panel"
                    role="group"
                    aria-label="Illustrasjoner"
                    onKeyDown={(event) => {
                        if (event.key === 'Escape') {
                            event.stopPropagation();
                            close();
                        }
                    }}
                >
                    <div className="illustration-picker__search">
                        <TextField
                            label="Søk"
                            value={query}
                            autoFocus
                            aria-describedby="illustrasjon-sokehjelp"
                            onChange={(event) => setQuery(event.target.value)}
                        />
                        <span id="illustrasjon-sokehjelp" className="char-count">
                            Navnene er på engelsk. Kategoriene kan søkes på norsk.
                        </span>
                    </div>
                    <div>
                        <button
                            type="button"
                            className="illustration-option illustration-option--none"
                            aria-pressed={!selected}
                            onClick={() => choose(null)}
                        >
                            Ingen
                        </button>
                    </div>
                    {groups.length === 0 && (
                        <Paragraph margin="none">Ingen illustrasjoner passer søket.</Paragraph>
                    )}
                    {groups.map((group) => (
                        <div key={group.category} role="group" aria-labelledby={groupHeadingId(group.category)}>
                            <Heading5 margin="none" id={groupHeadingId(group.category)}>
                                {group.label}
                            </Heading5>
                            <div className="illustration-grid">
                                {group.items.map((item) => (
                                    <button
                                        key={item.id}
                                        type="button"
                                        className="illustration-option"
                                        aria-pressed={item.id === value}
                                        title={item.name}
                                        onClick={() => choose(item.id)}
                                    >
                                        <img
                                            src={illustrationSrc(item.id, 'light')}
                                            alt={item.name}
                                            width={THUMBNAIL_SIZE}
                                            height={THUMBNAIL_SIZE}
                                            loading="lazy"
                                        />
                                    </button>
                                ))}
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}

export default IllustrationPicker;
