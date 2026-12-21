import { useEffect, useState } from 'react';
import { SmallAlertBox } from '@entur/alert';
import { PrimaryButton } from '@entur/button';
import { TextField } from '@entur/form';
import { Paragraph } from '@entur/typography';

import FormSection from './FormSection';
import SurfacePicker from './SurfacePicker';
import { NAME_MAX_LENGTH, PLACE_NAME_MAX_LENGTH, findElement } from '../boards/boardConfig';
import { adventKeysFrom, configFrom, draftFrom, updateElement } from '../boards/boardDraft';
import { hasErrors, validateBoardInput } from '../boards/boardValidation';
import { saveBoardConfig, saveBoardConfigWithAdventKeys } from '../boards/boardsRepository';
import { adventDate } from '../boards/advent';
import { fetchAdventKeys } from '../quiz/quizRepository';
import { networkNow } from '../time/networkClock';

/**
 * Oppsettet for én tavle.
 *
 * Overgang: draften har fått elementene fra `screen`, men skjemaene for dem
 * kommer i neste steg. Til da står navn, stedsnavn og flatene her, og skjermen
 * lagres uendret: `draftFrom` → `configFrom` er tapsfri.
 *
 * Denne komponenten eier draften. Oversettelsen til og fra config, og
 * operasjonene på draften, bor i boardDraft.js — utenfor .jsx, slik at de kan
 * testes.
 */
function BoardConfigForm({ board, userEmail }) {
    const [draft, setDraft] = useState(() => draftFrom(board, { year: networkNow().getFullYear() }));
    const [errors, setErrors] = useState({});
    const [saveError, setSaveError] = useState(null);
    const [saved, setSaved] = useState(false);
    const [saving, setSaving] = useState(false);
    // Fasitene ligger ikke i tavla, så de hentes for seg. Til de er hentet kan
    // ikke skjemaet lagres: en lagring uten dem ville slettet alle fasitene.
    const hasAdvent = Boolean(findElement(board.screen.middle, 'advent'));
    const [keysStatus, setKeysStatus] = useState(hasAdvent ? 'laster' : 'ok');

    useEffect(() => {
        if (!hasAdvent) {
            return undefined;
        }
        let current = true;
        fetchAdventKeys(board.id)
            .then((keys) => {
                if (!current) return;
                setDraft((existing) => withCorrectAnswers(existing, keys));
                setKeysStatus('ok');
            })
            .catch((error) => {
                console.error('Kunne ikke hente fasitene til julekalenderen', error);
                if (current) setKeysStatus('feil');
            });
        return () => {
            current = false;
        };
    }, [board.id, hasAdvent]);

    function update(field, value) {
        setSaved(false);
        setDraft((current) => ({ ...current, [field]: value }));
    }

    async function handleSubmit(event) {
        event.preventDefault();
        setSaveError(null);

        const validationErrors = validateBoardInput(draft);
        setErrors(validationErrors);
        if (hasErrors(validationErrors)) {
            return;
        }

        setSaving(true);
        try {
            if (findElement(draft.screen.middle, 'advent')) {
                await saveBoardConfigWithAdventKeys(configFrom(draft), userEmail, adventKeysFrom(draft, { now: networkNow() }));
            } else {
                await saveBoardConfig(configFrom(draft), userEmail);
            }
            setSaved(true);
        } catch (error) {
            console.error('Kunne ikke lagre oppsettet', error);
            setSaveError('Kunne ikke lagre oppsettet. Prøv igjen.');
        } finally {
            setSaving(false);
        }
    }

    // Feil i elementene har ikke noe felt å stå ved før skjemaene for dem
    // kommer. De vises samlet, så lagringen ikke stopper uten forklaring.
    const elementErrors = Object.keys(errors)
        .filter((key) => key.indexOf('.') !== -1)
        .map((key) => errors[key]);

    return (
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
            <div style={{ maxWidth: '20rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                <TextField
                    label="Navn"
                    value={draft.name}
                    maxLength={NAME_MAX_LENGTH}
                    onChange={(event) => update('name', event.target.value)}
                    variant={errors.name ? 'negative' : undefined}
                    feedback={errors.name ?? 'Vises bare her i admin.'}
                />
                <TextField
                    label="Stedsnavn"
                    value={draft.placeName}
                    maxLength={PLACE_NAME_MAX_LENGTH}
                    onChange={(event) => update('placeName', event.target.value)}
                    variant={errors.placeName ? 'negative' : undefined}
                    feedback={errors.placeName ?? `Gir «Velkommen til Entur ${draft.placeName || '…'}»`}
                />
            </div>

            <FormSection title="Skjermen">
                <Paragraph>Oppsett av skjermen kommer i neste steg.</Paragraph>
                <SurfacePicker
                    name="carouselSurface"
                    label="Farge på karusellen"
                    value={draft.carouselSurface}
                    onChange={(surface) => update('carouselSurface', surface)}
                    error={errors.carouselSurface}
                />
                <SurfacePicker
                    name="bottomSurface"
                    label="Farge på bunnstripa"
                    value={draft.bottomSurface}
                    onChange={(surface) => update('bottomSurface', surface)}
                    error={errors.bottomSurface}
                />
            </FormSection>

            {elementErrors.length > 0 && (
                <SmallAlertBox variant="negative">
                    Skjermen har feil som må rettes før den kan lagres: {elementErrors.join(' ')}
                </SmallAlertBox>
            )}
            {keysStatus === 'feil' && (
                <SmallAlertBox variant="negative">
                    Kunne ikke hente fasitene til julekalenderen. Last siden på nytt før du lagrer.
                </SmallAlertBox>
            )}
            {saveError && <SmallAlertBox variant="negative">{saveError}</SmallAlertBox>}
            {saved && !saving && (
                <SmallAlertBox variant="success">
                    Lagret. Skjermen oppdaterer seg selv innen noen sekunder.
                </SmallAlertBox>
            )}

            <div>
                <PrimaryButton type="submit" disabled={saving || keysStatus !== 'ok'}>
                    {saving ? 'Lagrer …' : 'Lagre oppsett'}
                </PrimaryButton>
            </div>
        </form>
    );
}

/**
 * Fletter fasitene fra `adventKeys` inn i lukene til julekalenderen. En fasit
 * fra et annet år enn kalenderens hører ikke til denne kalenderen og hoppes
 * over.
 */
function withCorrectAnswers(draft, keys) {
    const advent = findElement(draft.screen.middle, 'advent');
    if (!advent) {
        return draft;
    }
    const byDate = new Map(keys.map((key) => [key.date, key.correct]));
    return updateElement(draft, 'middle', advent.id, {
        doors: advent.doors.map((door, index) => {
            const date = adventDate(Number(advent.year), index + 1);
            return byDate.has(date) ? { ...door, correct: byDate.get(date) } : door;
        }),
    });
}

export default BoardConfigForm;
