import { Checkbox } from '@entur/form';

import FormSection from '../admin/FormSection';

/**
 * Bryteren for Vy-drakta i admin. Del av rampenisse-spøken; se README.md her.
 */
function VyDraktField({ draft, update }) {
    return (
        <FormSection
            title="Rampenisse"
            help="Kler tavla i Vy-farger for en dag. Husk å skru av igjen."
        >
            <Checkbox
                checked={draft.vyDrakt === true}
                onChange={(event) => update('vyDrakt', event.target.checked)}
            >
                Vy-drakt (rampenisse)
            </Checkbox>
        </FormSection>
    );
}

export default VyDraktField;
