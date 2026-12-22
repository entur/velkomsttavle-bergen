import { SmallAlertBox } from '@entur/alert';
import { SecondaryButton, TertiaryButton } from '@entur/button';
import { Radio, RadioGroup, TextField } from '@entur/form';
import { Paragraph } from '@entur/typography';

import {
    ADVENT_MAX_OPTIONS,
    ADVENT_OPTION_MAX_LENGTH,
    ADVENT_TEXT_MAX_LENGTH,
    isDoorLocked,
    normalizeAdventYear,
} from '../boards/advent';
import { canEditOption } from '../boards/boardDraft';
import { networkNow } from '../time/networkClock';

/**
 * Julekalenderens 24 luker i admin: tekst, svaralternativer og riktig svar.
 *
 * Hver luke er en `<details>` som er lukket til man klikker på den — 24 luker
 * med inntil fire alternativer hver er for mye å ha åpent på én gang.
 *
 * En luke uten alternativer er en tekstluke. Med alternativer er den en quiz,
 * og da må riktig svar velges. Fasiten lagres i `adventKeys`, ikke i tavla.
 *
 * Når luka har åpnet, er alternativene som var lagret låst: svarene lagrer
 * bare en indeks, så en endret rekkefølge ville endret hva tidligere svar
 * betyr. Nye alternativer bakerst går fint, og en tekstluke kan fortsatt gjøres
 * til quiz — også samme dag som quizen deployes. Riktig svar kan alltid
 * rettes, og poengene regnes da om.
 */
function AdventDoorsField({ element, errors, onChange }) {
    const year = normalizeAdventYear(Number(element.year));
    const now = networkNow();

    function changeDoor(index, changes) {
        onChange({ doors: element.doors.map((door, i) => (i === index ? { ...door, ...changes } : door)) });
    }

    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
            <Paragraph style={{ margin: 0 }}>
                Én luke åpnes hver dag fra 1. til 24. desember. Gi en luke
                svaralternativer for å gjøre den til et quizspørsmål med QR-kode
                på skjermen. En luke uten alternativer viser bare teksten.
            </Paragraph>

            <div style={{ maxWidth: '10rem' }}>
                <TextField
                    label="År"
                    value={element.year}
                    inputMode="numeric"
                    onChange={(event) => onChange({ year: event.target.value })}
                    variant={errors.adventYear ? 'negative' : undefined}
                    feedback={errors.adventYear}
                />
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                {element.doors.map((door, index) => (
                    <Door
                        // Lukene har fast plass og flytter seg aldri, så
                        // indeksen er en stabil nøkkel.
                        key={index}
                        number={index + 1}
                        door={door}
                        locked={year !== null && isDoorLocked(year, index + 1, now)}
                        onChange={(changes) => changeDoor(index, changes)}
                    />
                ))}
            </div>

            {errors.advent && <SmallAlertBox variant="negative">{errors.advent}</SmallAlertBox>}
        </div>
    );
}

function Door({ number, door, locked, onChange }) {
    const quiz = door.options.length > 0;

    function setOption(index, value) {
        onChange({ options: door.options.map((option, i) => (i === index ? value : option)) });
    }

    function removeOption(index) {
        // Riktig svar følger alternativet det pekte på, eller nullstilles om
        // det var det som ble fjernet.
        let correct = door.correct;
        if (correct === index) {
            correct = null;
        } else if (correct !== null && correct > index) {
            correct -= 1;
        }
        onChange({ options: door.options.filter((_, i) => i !== index), correct });
    }

    return (
        <details style={{ border: '1px solid #d0d0dc', borderRadius: '0.25rem', padding: '0.5rem 0.75rem' }}>
            <summary style={{ cursor: 'pointer', fontWeight: 600 }}>
                Luke {number}
                <span style={{ fontWeight: 400, marginLeft: '0.75rem', opacity: 0.75 }}>
                    {quiz ? 'Quiz · ' : ''}{door.text || 'Tom'}
                </span>
            </summary>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', marginTop: '0.75rem' }}>
                <TextField
                    label={quiz ? 'Spørsmål' : 'Tekst'}
                    value={door.text}
                    maxLength={ADVENT_TEXT_MAX_LENGTH}
                    onChange={(event) => onChange({ text: event.target.value })}
                />

                {quiz && (
                    <RadioGroup
                        name={`luke-${number}-riktig`}
                        label="Alternativer — velg det riktige"
                        value={door.correct === null ? null : String(door.correct)}
                        onChange={(event) => onChange({ correct: Number(event.target.value) })}
                    >
                        {door.options.map((option, index) => (
                            <div key={index} style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', marginTop: '0.5rem' }}>
                                <Radio value={String(index)}>{String.fromCharCode(65 + index)}</Radio>
                                <div style={{ flex: 1 }}>
                                    <TextField
                                        label={`Alternativ ${String.fromCharCode(65 + index)}`}
                                        value={option}
                                        maxLength={ADVENT_OPTION_MAX_LENGTH}
                                        disabled={!canEditOption(door, index, locked)}
                                        onChange={(event) => setOption(index, event.target.value)}
                                    />
                                </div>
                                {canEditOption(door, index, locked) && (
                                    <TertiaryButton type="button" onClick={() => removeOption(index)}>Fjern</TertiaryButton>
                                )}
                            </div>
                        ))}
                    </RadioGroup>
                )}

                {locked && door.savedOptionCount > 0 && (
                    <Paragraph style={{ margin: 0 }}>
                        Luka har åpnet — de lagrede alternativene er låst. Riktig svar kan rettes.
                    </Paragraph>
                )}

                {door.options.length < ADVENT_MAX_OPTIONS && (
                    <div>
                        <SecondaryButton
                            type="button"
                            onClick={() => onChange({
                                // Første gang: to tomme felt, siden én er for lite.
                                options: quiz ? [...door.options, ''] : ['', ''],
                            })}
                        >
                            {quiz ? 'Legg til alternativ' : 'Gjør til quiz'}
                        </SecondaryButton>
                    </div>
                )}
            </div>
        </details>
    );
}

export default AdventDoorsField;
