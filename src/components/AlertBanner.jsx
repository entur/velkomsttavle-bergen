import { BannerAlertBox } from '@entur/alert';

/**
 * Varslene øverst i toppfeltet.
 *
 * Bare visning: abonnementet og tidsvinduene ligger i `useBoardAlerts`, som
 * `TopField` kaller én gang. Da kan banneret flytte seg mellom slidene i
 * toppkarusellen uten at abonnementet kobles til på nytt.
 *
 * `alerts` er allerede filtrert og sortert, alvorligste først.
 */
function AlertBanner({ alerts }) {
    if (alerts.length === 0) {
        return null;
    }

    return (
        <div style={{ width: '100%', boxSizing: 'border-box', padding: '0 2rem 1.5rem', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
            {alerts.map((alert) => (
                // Skaleres opp: BannerAlertBox er dimensjonert for en laptop,
                // ikke en vegg-skjerm man leser fra andre siden av rommet.
                <div key={alert.id} style={{ fontSize: '1.375rem' }}>
                    <BannerAlertBox variant={alert.level} title={alert.title}>
                        {alert.body}
                    </BannerAlertBox>
                </div>
            ))}
        </div>
    );
}

export default AlertBanner;
