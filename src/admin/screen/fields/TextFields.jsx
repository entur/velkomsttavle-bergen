import { TextArea, TextField } from '@entur/form';

import IllustrationPicker from './IllustrationPicker';
import { TEXT_BODY_MAX_LENGTH, TEXT_TITLE_MAX_LENGTH } from '../../../boards/boardConfig';

/**
 * Tekstsiden: tittel, tekst og en illustrasjon.
 *
 * `maxLength` stopper skrivingen ved grensen, og telleren under feltet viser
 * hvor mye plass som er igjen før man møter den. Telleren er vår egen og ikke
 * `feedback`: Entur viser `feedback` bare sammen med en variant, og da ville
 * telleren stått som en feil eller med et infoikon.
 */
function TextFields({ element, errors, onChange }) {
    const titleCount = `tittel-teller-${element.id}`;
    const bodyCount = `tekst-teller-${element.id}`;
    return (
        <>
            <div>
                <TextField
                    label="Tittel"
                    value={element.title}
                    maxLength={TEXT_TITLE_MAX_LENGTH}
                    aria-describedby={titleCount}
                    onChange={(event) => onChange({ title: event.target.value })}
                    variant={errors.title ? 'negative' : undefined}
                    feedback={errors.title}
                />
                <CharacterCount id={titleCount} text={element.title} max={TEXT_TITLE_MAX_LENGTH} />
            </div>
            <div>
                <TextArea
                    label="Tekst (valgfri)"
                    value={element.body}
                    rows={4}
                    maxLength={TEXT_BODY_MAX_LENGTH}
                    aria-describedby={bodyCount}
                    onChange={(event) => onChange({ body: event.target.value })}
                    variant={errors.body ? 'negative' : undefined}
                    feedback={errors.body}
                />
                <CharacterCount id={bodyCount} text={element.body} max={TEXT_BODY_MAX_LENGTH} />
            </div>
            <IllustrationPicker
                value={element.illustration}
                onChange={(illustration) => onChange({ illustration })}
            />
        </>
    );
}

function CharacterCount({ id, text, max }) {
    return (
        <span id={id} className="char-count">
            {(text || '').length} av {max} tegn
        </span>
    );
}

export default TextFields;
