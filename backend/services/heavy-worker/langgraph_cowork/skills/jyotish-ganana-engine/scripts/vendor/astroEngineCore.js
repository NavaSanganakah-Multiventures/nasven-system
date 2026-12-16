import * as Astronomy from 'astronomy-engine';

export function parseISTtoUTC(year, month, day, hour = 0, minute = 0, second = 0) {
    const istTime = new Date(Date.UTC(year, month - 1, day, hour, minute, second));
    const utcTime = new Date(istTime.getTime() - (5.5 * 60 * 60 * 1000));
    return utcTime;
}

export function formatResponseTimestamps(utcDate) {
    const istString = new Intl.DateTimeFormat('en-IN', {
        timeZone: 'Asia/Kolkata',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: true
    }).format(utcDate);

    return {
        timestampUTC: utcDate.toISOString(),
        timestampIST: istString
    };
}

export async function getDynamicElevation(lat, lon) {
    // ऑफ़लाइन/बिना-नेटवर्क वातावरण के लिए: ऊँचाई 0 मानी जाती है (अंतर नगण्य)।
    return 0;
}

export async function createTopocentricObserver(lat, lon) {
    const elevation = await getDynamicElevation(lat, lon);
    return new Astronomy.Observer(lat, lon, elevation);
}

export function getLahiriAyanamsa(date) {
    const j2000 = new Date(Date.UTC(2000, 0, 1, 12, 0, 0));
    const yearsSinceJ2000 = (date.getTime() - j2000.getTime()) / (1000 * 60 * 60 * 24 * 365.25);
    return 23.85 + (yearsSinceJ2000 * 0.0139694);
}

export function getTopocentricSiderealLongitude(body, date, observer) {
    const time = new Astronomy.AstroTime(date);
    const equ = Astronomy.Equator(body, time, observer, true, true);
    const ecl = Astronomy.Ecliptic(equ.vec);
    const tropicalLon = ecl.elon;

    const ayanamsa = getLahiriAyanamsa(date);
    let siderealLon = tropicalLon - ayanamsa;
    if (siderealLon < 0) {
        siderealLon += 360;
    }
    return siderealLon;
}

export function hasCrossedTarget(prevLon, currLon, targetDegree) {
    if (prevLon <= targetDegree && currLon > targetDegree) {
        if (currLon - prevLon < 180) {
            return true;
        }
    }

    if (prevLon > 300 && currLon < 60) {
        let normalizedCurr = currLon + 360;
        let normalizedTarget = targetDegree === 0 ? 360 : targetDegree;

        if (prevLon <= normalizedTarget && normalizedCurr > normalizedTarget) {
            return true;
        }
    }

    return false;
}

export function funnelSearch(startDate, checkConditionFn, maxDaysToSearch = 366) {
    let currentDate = new Date(startDate.getTime());
    let previousDate = new Date(startDate.getTime());
    let targetCrossed = false;

    let daysSearched = 0;
    while (!targetCrossed && daysSearched <= maxDaysToSearch) {
        previousDate = new Date(currentDate.getTime());
        currentDate.setUTCDate(currentDate.getUTCDate() + 1);

        if (checkConditionFn(currentDate, previousDate)) {
            targetCrossed = true;
            break;
        }
        daysSearched++;
    }

    if (!targetCrossed) return null;

    currentDate = new Date(previousDate.getTime());
    targetCrossed = false;

    for (let i = 0; i <= 24; i++) {
        previousDate = new Date(currentDate.getTime());
        currentDate.setUTCHours(currentDate.getUTCHours() + 1);

        if (checkConditionFn(currentDate, previousDate)) {
            targetCrossed = true;
            break;
        }
    }

    currentDate = new Date(previousDate.getTime());
    targetCrossed = false;

    for (let i = 0; i <= 60; i++) {
        previousDate = new Date(currentDate.getTime());
        currentDate.setUTCMinutes(currentDate.getUTCMinutes() + 1);

        if (checkConditionFn(currentDate, previousDate)) {
            targetCrossed = true;
            break;
        }
    }

    currentDate = new Date(previousDate.getTime());
    targetCrossed = false;

    for (let i = 0; i <= 60; i++) {
        previousDate = new Date(currentDate.getTime());
        currentDate.setUTCSeconds(currentDate.getUTCSeconds() + 1);

        if (checkConditionFn(currentDate, previousDate)) {
            targetCrossed = true;
            break;
        }
    }

    return currentDate;
}
