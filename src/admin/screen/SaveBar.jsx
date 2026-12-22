import { SmallAlertBox } from '@entur/alert';
import { PrimaryButton } from '@entur/button';

/**
 * «Lagre» og meldingene om lagringen, fast nederst i vinduet.
 *
 * Linja vises bare når det er noe å si: ulagrede endringer, en lagring som
 * pågår, eller utfallet av den siste. Uten endringer er det ingenting å lagre,
 * og en knapp som alltid står der, sier ikke fra om at noe er ulagret.
 *
 * Feil i skjemaet står ved feltet de gjelder, og lagringen åpner kortet med
 * den første feilen, så de gjentas ikke her. `canSave` er usann til fasitene
 * til julekalenderen er hentet: en lagring uten dem ville slettet dem. Mens de
 * hentes, står det hvorfor knappen er grå (`keysLoading`), ellers ser det ut
 * som en feil.
 */
function SaveBar({ dirty, saving, saved, saveError, keysLoading, keysError, canSave, onSave }) {
    if (!dirty && !saving && !saved && !saveError && !keysError) {
        return null;
    }

    return (
        <div className="save-bar" role="region" aria-label="Lagring">
            <div className="save-bar__messages">
                {keysError && (
                    <SmallAlertBox variant="negative">
                        Kunne ikke hente fasitene til julekalenderen. Last siden på nytt før du lagrer.
                    </SmallAlertBox>
                )}
                {keysLoading && (dirty || saving) && (
                    <SmallAlertBox variant="information">Henter fasit for julekalenderen …</SmallAlertBox>
                )}
                {saveError && <SmallAlertBox variant="negative">{saveError}</SmallAlertBox>}
                {saved && !saving && !dirty && (
                    <SmallAlertBox variant="success">
                        Lagret. Skjermen oppdaterer seg selv innen noen sekunder.
                    </SmallAlertBox>
                )}
            </div>
            {(dirty || saving) && (
                <PrimaryButton type="button" onClick={onSave} disabled={saving || !canSave}>
                    {saving ? 'Lagrer …' : 'Lagre'}
                </PrimaryButton>
            )}
        </div>
    );
}

export default SaveBar;
