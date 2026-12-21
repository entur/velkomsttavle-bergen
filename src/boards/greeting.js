/**
 * Hilsenen under overskriften når tavla har `text: 'auto'`: den følger
 * klokkeslett og ukedag, og ønsker god jul i desember.
 *
 * Lå tidligere inne i App.jsx. Flyttet hit for å kunne testes uten JSX.
 */
const NORMAL = {
    weekend: 'Vi håper du får en strålende helg!',
    morning: 'God morgen, vi ønsker deg en fin dag på kontoret!',
    midday: 'Entur gjør det enklere å reise kollektivt i hele Norge!',
    evening: 'Vel hjem. Håper du får en fin kveld!',
    night: 'Vi ønsker deg en fin dag på kontoret!',
};

const CHRISTMAS = {
    weekend: 'God jul, og en strålende helg!',
    morning: 'God morgen, og god jul!',
    midday: 'God jul fra alle oss i Entur!',
    evening: 'Vel hjem, og god jul!',
    night: 'God jul fra alle oss i Entur!',
};

// Tekstsettet velges av kalleren (tavlas scene), ikke av datoen her.
export function greetingAt(date, { christmas = false } = {}) {
    const texts = christmas ? CHRISTMAS : NORMAL;
    return texts[partOfWeek(date)];
}

function partOfWeek(date) {
    const hour = date.getHours();
    const day = date.getDay(); // 0 = søndag, 1 = mandag, ..., 5 = fredag, 6 = lørdag
    // Helgen varer fra fredag klokka seks til mandag klokka seks.
    if ((day === 5 && hour >= 6) || day === 6 || day === 0 || (day === 1 && hour < 6)) {
        return 'weekend';
    }
    if (hour >= 6 && hour < 10) {
        return 'morning';
    }
    if (hour >= 10 && hour < 14) {
        return 'midday';
    }
    if (hour >= 14) {
        return 'evening';
    }
    return 'night';
}
