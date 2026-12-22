import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { healthUrlsKey } from './healthUrlsKey.js';

const api = { id: 'a', name: 'API', url: 'https://api.entur.io/health' };
const web = { id: 'b', name: 'Web', url: 'https://web.entur.io/health' };
const element = (...checks) => ({ type: 'status', checks });

describe('healthUrlsKey', () => {
    it('er null uten et aktivt driftsstatus-element', () => {
        assert.equal(healthUrlsKey(undefined), null);
    });

    it('er den samme når tjenestene bytter rekkefølge eller navn', () => {
        const key = healthUrlsKey(element(api, web));
        assert.equal(healthUrlsKey(element(web, api)), key);
        assert.equal(healthUrlsKey(element({ ...web, name: 'Nettsida' }, api)), key);
    });

    it('er ny når en adresse legges til, fjernes eller endres', () => {
        const key = healthUrlsKey(element(api));
        assert.notEqual(healthUrlsKey(element(api, web)), key);
        assert.notEqual(healthUrlsKey(element()), key);
        assert.notEqual(healthUrlsKey(element({ ...api, url: web.url })), key);
    });

    it('rører ikke rekkefølgen i elementet', () => {
        const status = element(web, api);
        healthUrlsKey(status);
        assert.deepEqual(status.checks, [web, api]);
    });

    it('kan leses tilbake som lista med adresser', () => {
        assert.deepEqual(JSON.parse(healthUrlsKey(element(web, api))), [api.url, web.url]);
    });
});
