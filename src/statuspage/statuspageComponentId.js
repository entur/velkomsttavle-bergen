/** Id-en til en komponent på status.entur.org, for eksempel `cxc9xw40tmtr`. */
export const COMPONENT_ID_PATTERN = /^[a-z0-9]{4,40}$/;

export function isComponentId(value) {
    return typeof value === 'string' && COMPONENT_ID_PATTERN.test(value);
}
