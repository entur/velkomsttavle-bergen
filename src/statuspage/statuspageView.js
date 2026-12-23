/**
 * Det bunnstripa skal si, ut fra svaret fra status.entur.org og tjenestene som
 * er valgt på tavla. Bare tekst og rekkefølge; utseendet er i `StatuspageStripe`.
 */
const TIME_ZONE = 'Europe/Oslo';

/** Planlagt vedlikehold vises fra så lenge før det starter. */
export const PLANNED_AHEAD_MS = 24 * 60 * 60 * 1000;

/** Så mange tjenester nevnes med navn når det ikke er noen meldinger. */
const NAMES_MAX = 3;

/** Hvor alvorlig en hendelse er. Mange ekte hendelser har `none`. */
const IMPACT_RANK = { critical: 0, major: 1, minor: 2, none: 3 };

/** En tjeneste som ikke er i orden, uten at noen har skrevet en melding om den. */
const COMPONENT_PROBLEMS = {
    major_outage: { rank: 0, severity: 'down', detail: 'Tjenesten er nede' },
    partial_outage: { rank: 1, severity: 'down', detail: 'Tjenesten er delvis nede' },
    degraded_performance: { rank: 2, severity: 'warning', detail: 'Tjenesten er treg eller ustabil' },
    under_maintenance: { rank: 4, severity: 'maintenance', detail: 'Vedlikehold pågår' },
};

const UNKNOWN_PROBLEM = { rank: 3, severity: 'warning', detail: 'Tjenesten er ikke i normal drift' };

const INCIDENT_STATUS = {
    investigating: 'Undersøkes',
    identified: 'Årsaken er funnet',
    monitoring: 'Rettet, følges med på',
};

/**
 * `{ state, text, messages }`, der `state` er
 * - `checking`: ikke noe svar ennå
 * - `noContact`: ikke noe svar på ti minutter
 * - `missing`: ingen av de valgte tjenestene finnes lenger
 * - `clear`: ingen meldinger om de valgte tjenestene
 * - `messages`: `messages` har minst én, og den verste står først
 */
export function statuspageView({ data, components, now }) {
    if (data && !data.contact) {
        return view('noContact', 'Får ikke kontakt med status.entur.org');
    }
    if (!data || !data.summary) {
        return view('checking', 'Sjekker driftsmeldinger …');
    }
    const { summary } = data;
    const selected = new Set(components.map((component) => component.id));
    const found = summary.components.filter((component) => selected.has(component.id));
    const messages = messagesFor(summary, found, selected, now);
    if (messages.length > 0) {
        return { state: 'messages', text: null, messages };
    }
    if (found.length === 0) {
        return view('missing', 'Finner ikke de valgte tjenestene på status.entur.org');
    }
    return view('clear', `Ingen driftsmeldinger for ${namesOf(found)}`);
}

function view(state, text) {
    return { state, text, messages: [] };
}

function messagesFor(summary, found, selected, now) {
    const names = new Map(summary.components.map((component) => [component.id, component.name]));
    const ranked = [];
    const explained = new Set();

    for (const notice of summary.notices) {
        const ids = notice.componentIds.filter((id) => selected.has(id));
        const entry = ids.length > 0 ? rankNotice(notice, now) : null;
        if (!entry) {
            continue;
        }
        // Et vedlikehold som ikke har begynt, forklarer ikke at noe er nede nå.
        if (!entry.planned) {
            ids.forEach((id) => explained.add(id));
        }
        // En hendelse kan være merket mildere enn tjenesten den gjelder. Den
        // verste av de to bestemmer farge og plass.
        const worst = entry.planned ? entry : found
            .filter((component) => ids.includes(component.id) && component.status !== 'operational')
            .map((component) => problemOf(component))
            .reduce((a, b) => (b.rank < a.rank ? b : a), entry);
        ranked.push({
            rank: worst.rank,
            startsAt: notice.startsAt ? notice.startsAt.getTime() : 0,
            message: {
                id: notice.id,
                severity: worst.severity,
                title: notice.title,
                detail: [entry.detail, listOf(ids.map((id) => names.get(id)).filter(Boolean))].filter(Boolean).join(' · '),
            },
        });
    }

    for (const component of found) {
        if (component.status === 'operational' || explained.has(component.id)) {
            continue;
        }
        const problem = problemOf(component);
        ranked.push({
            rank: problem.rank,
            startsAt: 0,
            message: { id: component.id, severity: problem.severity, title: component.name, detail: problem.detail },
        });
    }

    return ranked
        .sort((a, b) => a.rank - b.rank || a.startsAt - b.startsAt)
        .map((entry) => entry.message);
}

function problemOf(component) {
    return Object.prototype.hasOwnProperty.call(COMPONENT_PROBLEMS, component.status)
        ? COMPONENT_PROBLEMS[component.status]
        : UNKNOWN_PROBLEM;
}

/** Rang, alvor og tekst for en melding, eller `null` når den ikke skal vises nå. */
function rankNotice(notice, now) {
    if (!notice.maintenance) {
        const rank = IMPACT_RANK[notice.impact] ?? IMPACT_RANK.none;
        return {
            rank,
            severity: rank <= IMPACT_RANK.major ? 'down' : 'warning',
            detail: INCIDENT_STATUS[notice.status] ?? 'Pågår',
        };
    }
    if (notice.status !== 'scheduled') {
        return { rank: 4, severity: 'maintenance', detail: withEnd('Vedlikehold pågår', notice, now) };
    }
    // Står fortsatt som planlagt. Uten tidspunkt vet vi ikke når, og er tiden
    // gått ut, har noen glemt å avslutte det.
    if (!notice.startsAt || notice.startsAt - now > PLANNED_AHEAD_MS || (notice.endsAt || notice.startsAt) <= now) {
        return null;
    }
    // Vinduet har begynt, men ingen har satt det i gang på status.entur.org.
    if (notice.startsAt <= now) {
        return { rank: 4, severity: 'maintenance', detail: withEnd('Planlagt vedlikehold', notice, now) };
    }
    return {
        rank: 5,
        planned: true,
        severity: 'maintenance',
        detail: withEnd(`Planlagt vedlikehold ${dayAndTime(notice.startsAt, now)}`, notice, notice.startsAt),
    };
}

/** Slutten med klokkeslett, og med dagen når den er en annen enn `from`. */
function withEnd(text, notice, from) {
    if (!notice.endsAt || notice.endsAt <= from) {
        return text;
    }
    const sameDay = dateKey(notice.endsAt) === dateKey(from);
    return `${text} til ${sameDay ? `kl. ${timeOf(notice.endsAt)}` : dateAndTime(notice.endsAt)}`;
}

function dayAndTime(date, now) {
    if (dateKey(date) === dateKey(now)) {
        return `i dag kl. ${timeOf(date)}`;
    }
    // Planlagt vedlikehold vises bare et døgn fram, så en annen dato er i morgen.
    return `i morgen kl. ${timeOf(date)}`;
}

function dateAndTime(date) {
    const day = new Intl.DateTimeFormat('nb-NO', { timeZone: TIME_ZONE, day: 'numeric', month: 'long' }).format(date);
    return `${day} kl. ${timeOf(date)}`;
}

function timeOf(date) {
    return new Intl.DateTimeFormat('nb-NO', {
        timeZone: TIME_ZONE, hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    }).format(date);
}

function dateKey(date) {
    return new Intl.DateTimeFormat('sv-SE', { timeZone: TIME_ZONE }).format(date);
}

function namesOf(components) {
    return components.length > NAMES_MAX
        ? `de ${components.length} valgte tjenestene`
        : listOf(components.map((component) => component.name));
}

function listOf(names) {
    return names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} og ${names[names.length - 1]}`;
}
