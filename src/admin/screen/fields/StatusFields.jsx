import { useEffect, useRef, useState } from 'react';
import { SmallAlertBox } from '@entur/alert';
import { IconButton, SecondaryButton, TertiaryButton } from '@entur/button';
import { TextField } from '@entur/form';
import { DownArrowIcon, UpArrowIcon } from '@entur/icons';
import { Paragraph } from '@entur/typography';

import { ADD_CHECK_FOCUS_KEY, checkFocusKey, moveCheckFocusKey } from '../focusKeys';
import { useFocusKey } from '../useFocusKey';
import {
    STATUS_CHECKS_MAX,
    STATUS_NAME_MAX_LENGTH,
    STATUS_TITLE_MAX_LENGTH,
} from '../../../boards/boardConfig';
import { newCheck } from '../../../boards/boardDraft';
import { fetchHealth } from '../../../health/healthCheck';
import { healthTestMessage } from '../../../health/healthTestMessage';
import { isHealthUrl } from '../../../health/healthUrl';

/**
 * Driftsstatusen: en valgfri tittel og inntil ti tjenester, hver med navn,
 * adresse og en test av adressen.
 *
 * Testen bor her og ikke i draften, siden den ikke skal lagres. Den huskes per
 * tjeneste sammen med adressen den gjaldt, og vises bare når det er den adressen
 * som står i feltet. Da kan et tregt svar aldri havne på feil adresse, og
 * tjenestene kan flyttes og fjernes mens det ventes på svar.
 */
function StatusFields({ element, errors, onChange }) {
    const { checks } = element;
    const { root, focusOn } = useFocusKey();
    // Id → { url, label, message }. `message` er null til svaret har kommet.
    const [tests, setTests] = useState({});
    const mounted = useRef(false);
    const helpId = `adresse-hjelp-${element.id}`;
    const full = checks.length >= STATUS_CHECKS_MAX;

    // Skjemaet lukkes når et annet kort åpnes, og svaret kan komme etter det.
    useEffect(() => {
        mounted.current = true;
        return () => {
            mounted.current = false;
        };
    }, []);

    function changeCheck(id, changes) {
        onChange({ checks: checks.map((check) => (check.id === id ? { ...check, ...changes } : check)) });
    }

    function add() {
        const check = newCheck();
        onChange({ checks: [...checks, check] });
        focusOn(checkFocusKey(check.id));
    }

    /** Fokus går til den neste tjenesten, eller den forrige om det var den siste. */
    function remove(index) {
        const neighbour = checks[index + 1] || checks[index - 1];
        onChange({ checks: checks.filter((_, i) => i !== index) });
        focusOn(neighbour ? checkFocusKey(neighbour.id) : ADD_CHECK_FOCUS_KEY);
    }

    function move(index, delta) {
        const to = index + delta;
        const moved = checks.slice();
        moved[index] = checks[to];
        moved[to] = checks[index];
        onChange({ checks: moved });
        // Pila blir grå når tjenesten er ytterst, og en grå knapp kan ikke ha
        // fokus. Da går fokus til den andre pila.
        const atEnd = to + delta < 0 || to + delta >= checks.length;
        focusOn(moveCheckFocusKey(checks[index].id, atEnd ? -delta : delta));
    }

    async function test(id, url, label) {
        setTests((current) => ({ ...current, [id]: { url, label, message: null } }));
        const message = healthTestMessage(await fetchHealth(url));
        if (!mounted.current) {
            return;
        }
        // Er en ny adresse testet i mellomtiden, er dette svaret for gammelt.
        setTests((current) => (
            current[id].url === url ? { ...current, [id]: { ...current[id], message } } : current
        ));
    }

    return (
        <div ref={root} className="status-fields">
            <TextField
                label="Tittel (valgfri)"
                value={element.title}
                maxLength={STATUS_TITLE_MAX_LENGTH}
                onChange={(event) => onChange({ title: event.target.value })}
                variant={errors.title ? 'negative' : undefined}
                feedback={errors.title}
            />
            <Paragraph margin="none" id={helpId}>
                Adressen må kunne leses fra en nettleser uten innlogging (CORS). Spring
                Boot-apper bak Apigee har ofte /actuator/health. Adressene kan leses av
                alle, så ikke bruk en adresse med nøkler i.
            </Paragraph>
            {checks.map((check, index) => {
                // Den samme adressen som lagres, uten mellomrom rundt.
                const url = check.url.trim();
                const label = check.name.trim() || `tjeneste ${index + 1}`;
                return (
                    <CheckRow
                        key={check.id}
                        check={check}
                        label={label}
                        helpId={helpId}
                        nameError={errors[`check-${check.id}-name`]}
                        urlError={errors[`check-${check.id}-url`]}
                        testable={isHealthUrl(url)}
                        result={tests[check.id]?.url === url ? tests[check.id] : null}
                        isFirst={index === 0}
                        isLast={index === checks.length - 1}
                        onChange={(changes) => changeCheck(check.id, changes)}
                        onTest={() => test(check.id, url, label)}
                        onMove={(delta) => move(index, delta)}
                        onRemove={() => remove(index)}
                    />
                );
            })}
            {errors.checks && <SmallAlertBox variant="negative">{errors.checks}</SmallAlertBox>}
            <div>
                <SecondaryButton
                    type="button"
                    size="small"
                    data-focus-key={ADD_CHECK_FOCUS_KEY}
                    disabled={full}
                    onClick={add}
                >
                    Legg til tjeneste
                </SecondaryButton>
            </div>
            {full && <Paragraph margin="none">Du kan ha høyst {STATUS_CHECKS_MAX} tjenester</Paragraph>}
        </div>
    );
}

/**
 * Én tjeneste. Knappene er like i alle radene, så de har navnet på tjenesten i
 * `aria-label`.
 *
 * Adressen har ingen `maxLength`: en innlimt adresse ville blitt kuttet i
 * stillhet, og sett riktig ut. Valideringen sier fra i stedet.
 */
function CheckRow({
    check, label, helpId, nameError, urlError, testable, result, isFirst, isLast, onChange, onTest, onMove, onRemove,
}) {
    const running = result !== null && result.message === null;
    const noteId = `test-hjelp-${check.id}`;

    return (
        <div className="status-check" role="group" aria-label={label}>
            <div className="status-check__fields">
                <TextField
                    label="Navn"
                    value={check.name}
                    maxLength={STATUS_NAME_MAX_LENGTH}
                    data-focus-key={checkFocusKey(check.id)}
                    onChange={(event) => onChange({ name: event.target.value })}
                    variant={nameError ? 'negative' : undefined}
                    feedback={nameError}
                />
                <TextField
                    label="Adresse"
                    value={check.url}
                    inputMode="url"
                    spellCheck={false}
                    aria-describedby={helpId}
                    onChange={(event) => onChange({ url: event.target.value })}
                    variant={urlError ? 'negative' : undefined}
                    feedback={urlError}
                />
            </div>
            <div className="status-check__actions">
                {/* Under testen er knappen bare `aria-disabled`: med `disabled`
                    ville den mistet fokus hver gang man testet fra tastaturet. */}
                <SecondaryButton
                    type="button"
                    size="small"
                    loading={running}
                    disabled={!testable}
                    aria-disabled={!testable || running}
                    aria-label={`${running ? 'Tester' : 'Test'} ${label}`}
                    aria-describedby={noteId}
                    onClick={running ? undefined : onTest}
                >
                    Test
                </SecondaryButton>
                <IconButton
                    type="button"
                    size="small"
                    aria-label={`Flytt ${label} opp`}
                    data-focus-key={moveCheckFocusKey(check.id, -1)}
                    disabled={isFirst}
                    onClick={() => onMove(-1)}
                >
                    <UpArrowIcon aria-hidden="true" />
                </IconButton>
                <IconButton
                    type="button"
                    size="small"
                    aria-label={`Flytt ${label} ned`}
                    data-focus-key={moveCheckFocusKey(check.id, 1)}
                    disabled={isLast}
                    onClick={() => onMove(1)}
                >
                    <DownArrowIcon aria-hidden="true" />
                </IconButton>
                <TertiaryButton type="button" aria-label={`Fjern ${label}`} onClick={onRemove}>Fjern</TertiaryButton>
            </div>
            <div>
                <span id={noteId} className="char-count">
                    Testen kjøres fra din nettleser. Skjermen står på et annet nett.
                </span>
                {/* Står her også når den er tom: skjermlesere leser bare opp
                    endringer i et område de allerede kjenner. */}
                <div className="status-check__result" aria-live="polite">
                    {result?.message && (
                        <SmallAlertBox variant={result.message.variant} width="fit-content">
                            {/* Flere tester kan pågå samtidig, så opplesingen må si
                                hvilken. Navnet er fra da testen startet, ellers ville
                                svaret blitt lest opp på nytt mens navnet skrives. */}
                            <span className="visually-hidden">{result.label}: </span>
                            {result.message.text}
                        </SmallAlertBox>
                    )}
                </div>
            </div>
        </div>
    );
}

export default StatusFields;
