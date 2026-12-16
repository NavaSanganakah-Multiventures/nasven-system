import { AstroTime, Observer, SiderealTime } from 'astronomy-engine';
import { getAyanamsa, toNirayana, getPlanetaryPositions } from './astroLogic.js';

// getLagnaNirayana was redundant since getPlanetaryPositions calculates lagna. Removed dead code.

// Function to find Shubh Lagna intervals in a specific date
export function findShubhLagnasForDate(dateStr, lat, lon) {
    const intervals = [];
    const baseDate = new Date(dateStr);

    // We check every 30 minutes to see if 7th or 8th house has malefic planets
    // Malefics: Sun, Mars, Saturn, Rahu, Ketu
    for (let hour = 0; hour < 24; hour++) { // Check full 24 hours
        for (let min = 0; min < 60; min += 30) {
            const checkTime = new Date(baseDate);
            checkTime.setUTCHours(hour, min, 0, 0);

            const positions = getPlanetaryPositions(checkTime, lat, lon);
            const lagnaRashi = Math.floor(positions['lagna'].nirayana / 30) + 1;

            let isShubh = true;
            let badHouseReasons = [];

            // Calculate house for each malefic
            const malefics = ['Sun', 'Mars', 'Saturn']; // Note: Rahu & Ketu are not in standard planets array by default, but handled as nodes

            for (const p of malefics) {
                const planetRashi = positions[p].rashiNum;

                // Simplified relative house calculation
                let house = planetRashi - lagnaRashi + 1;
                if (house <= 0) house += 12;

                if (house === 7) {
                    isShubh = false;
                    badHouseReasons.push(`7वें भाव में ${positions[p].name} है`);
                } else if (house === 8) {
                    isShubh = false;
                    badHouseReasons.push(`8वें भाव में ${positions[p].name} है`);
                }
            }

            // Check Rahu / Ketu
            if (positions['Rahu'] && positions['Rahu'].rashiNum) {
                let rahuHouse = positions['Rahu'].rashiNum - lagnaRashi + 1;
                if (rahuHouse <= 0) rahuHouse += 12;
                if (rahuHouse === 7) isShubh = false;
                if (rahuHouse === 8) isShubh = false;
            }

            if (positions['Ketu'] && positions['Ketu'].rashiNum) {
                let ketuHouse = positions['Ketu'].rashiNum - lagnaRashi + 1;
                if (ketuHouse <= 0) ketuHouse += 12;
                if (ketuHouse === 7) isShubh = false;
                if (ketuHouse === 8) isShubh = false;
            }

            if (isShubh) {
                intervals.push({
                    time: checkTime.toISOString().split('T')[1].substring(0, 5) + ' UTC',
                    lagnaRashi: lagnaRashi
                });
            }
        }
    }

    // Aggregate intervals
    const formatted = [];
    if (intervals.length > 0) {
        let currentGroup = [intervals[0]];

        for (let i = 1; i < intervals.length; i++) {
            // Check if contiguous (30 min difference)
            // intervals are generated sequentially, so just checking adjacent ones if they differ by 30 mins
            const prevTimeStr = currentGroup[currentGroup.length - 1].time; // "HH:MM UTC"
            const currTimeStr = intervals[i].time;

            const [prevH, prevM] = prevTimeStr.split(' ')[0].split(':').map(Number);
            const [currH, currM] = currTimeStr.split(' ')[0].split(':').map(Number);

            const prevTotalMins = prevH * 60 + prevM;
            const currTotalMins = currH * 60 + currM;

            const isContiguous = (currTotalMins - prevTotalMins) === 30;

            if (intervals[i].lagnaRashi === currentGroup[0].lagnaRashi && isContiguous) {
                currentGroup.push(intervals[i]);
            } else {
                formatted.push({
                    lagnaRashi: currentGroup[0].lagnaRashi,
                    startTime: currentGroup[0].time,
                    endTime: currentGroup[currentGroup.length - 1].time
                });
                currentGroup = [intervals[i]];
            }
        }
        if (currentGroup.length > 0) {
            formatted.push({
                lagnaRashi: currentGroup[0].lagnaRashi,
                startTime: currentGroup[0].time,
                endTime: currentGroup[currentGroup.length - 1].time
            });
        }
    }

    return formatted;
}
