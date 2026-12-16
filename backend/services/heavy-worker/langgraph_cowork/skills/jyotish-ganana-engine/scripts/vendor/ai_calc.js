import { AstroTime, Observer, GeoVector, Ecliptic, SiderealTime } from 'astronomy-engine';

// Helper to get Ayanamsa
function getAyanamsa(t) {
    const T = t.tt / 36525.0;
    return 23.853056 + T * (1.39656 - 0.00009 * T);
}

const RASHI_NAMES = ["मेष", "वृषभ", "मिथुन", "कर्क", "सिंह", "कन्या", "तुला", "वृश्चिक", "धनु", "मकर", "कुंभ", "मीन"];
const NAK_NAMES = ["अश्विनी", "भरणी", "कृत्तिका", "रोहिणी", "मृगशिरा", "आर्द्रा", "पुनर्वसु", "पुष्य", "आश्लेषा", "मघा", "पूर्वा फाल्गुनी", "उत्तरा फाल्गुनी", "हस्त", "चित्रा", "स्वाति", "विशाखा", "अनुराधा", "ज्येष्ठा", "मूल", "पूर्वाषाढ़ा", "उत्तराषाढ़ा", "श्रवण", "धनिष्ठा", "शतभिषा", "पूर्वा भाद्रपद", "उत्तरा भाद्रपद", "रेवती"];

// Helper to get Navamsha (D9) Rashi
function getD9Rashi(nirayana) {
    const signIndex = Math.floor(nirayana / 30);
    const degreeInSign = nirayana % 30;
    const navamsha = Math.floor(degreeInSign / (30 / 9)); // 0 to 8
    const element = signIndex % 4; // 0=Fire, 1=Earth, 2=Air, 3=Water
    let startSignForD9 = 0;
    if (element === 0) startSignForD9 = 0; // Aries
    else if (element === 1) startSignForD9 = 9; // Capricorn
    else if (element === 2) startSignForD9 = 6; // Libra
    else if (element === 3) startSignForD9 = 3; // Cancer
    const d9Index = (startSignForD9 + navamsha) % 12;
    return { name: RASHI_NAMES[d9Index], rashiNum: d9Index + 1 };
}

// Calculate generic position logic (like gochar.js)
// --- Rashi Awastha Logic ---
function getRashiAwastha(planetKey, rashiNum, degree) {
    // Rashi nums: 1=Aries to 12=Pisces
    const degInSign = degree % 30;

    // 0: Sun, 1: Moon, 2: Mars, 3: Mercury, 4: Jupiter, 5: Venus, 6: Saturn
    const rashiLords = [2, 5, 3, 1, 0, 3, 5, 2, 4, 6, 6, 4];
    const pIndexMap = { 'sun': 0, 'moon': 1, 'mars': 2, 'mercury': 3, 'jupiter': 4, 'venus': 5, 'saturn': 6 };
    const pIdx = pIndexMap[planetKey];

    if (planetKey === 'rahu' || planetKey === 'ketu') {
        // Simple logic for nodes: Rahu exalted in Taurus/Gemini, Ketu in Scorpio/Sagittarius
        if (planetKey === 'rahu') {
            if (rashiNum === 2 || rashiNum === 3) return 'उच्च';
            if (rashiNum === 8 || rashiNum === 9) return 'नीच';
            if (rashiNum === 6) return 'स्वराशि'; // Mooltrikon/Own acting
            return 'शत्रु/मित्र'; // Simplified
        } else {
            if (rashiNum === 8 || rashiNum === 9) return 'उच्च';
            if (rashiNum === 2 || rashiNum === 3) return 'नीच';
            if (rashiNum === 12) return 'स्वराशि';
            return 'शत्रु/मित्र';
        }
    }

    // Exaltation (Uchcha)
    const exaltation = { 'sun': 1, 'moon': 2, 'mars': 10, 'mercury': 6, 'jupiter': 4, 'venus': 12, 'saturn': 7 };
    // Debilitation (Neech)
    const debilitation = { 'sun': 7, 'moon': 8, 'mars': 4, 'mercury': 12, 'jupiter': 10, 'venus': 6, 'saturn': 1 };
    // Own Sign (Swarashi)
    const ownSigns = { 'sun': [5], 'moon': [4], 'mars': [1,8], 'mercury': [3,6], 'jupiter': [9,12], 'venus': [2,7], 'saturn': [10,11] };
    // Mooltrikon
    const mooltrikon = { 'sun': {r:5, d:20}, 'moon': {r:2, d:27}, 'mars': {r:1, d:12}, 'mercury': {r:6, d:20}, 'jupiter': {r:9, d:10}, 'venus': {r:7, d:15}, 'saturn': {r:11, d:20} };

    if (rashiNum === exaltation[planetKey]) return 'उच्च';
    if (rashiNum === debilitation[planetKey]) return 'नीच';

    const mt = mooltrikon[planetKey];
    if (rashiNum === mt.r && degInSign <= mt.d) return 'मूलत्रिकोण';

    if (ownSigns[planetKey].includes(rashiNum)) return 'स्वराशि';

    // Naisargika Maitri (Natural Friendship)
    const naisargikaMaitri = {
        0: { friends: [1, 2, 4], enemies: [5, 6] },
        1: { friends: [0, 3], enemies: [] },
        2: { friends: [0, 1, 4], enemies: [3] },
        3: { friends: [0, 5], enemies: [1] },
        4: { friends: [0, 1, 2], enemies: [3, 5] },
        5: { friends: [3, 6], enemies: [0, 1] },
        6: { friends: [3, 5], enemies: [0, 1, 2] }
    };

    const lordIdx = rashiLords[rashiNum - 1];
    if (naisargikaMaitri[pIdx].friends.includes(lordIdx)) return 'मित्र';
    if (naisargikaMaitri[pIdx].enemies.includes(lordIdx)) return 'शत्रु';
    return 'सम';
}

function getPositions(dateObj, latitude, longitude) {
    const time = new AstroTime(dateObj);
    const observer = new Observer(latitude, longitude, 0);

    const T = time.tt / 36525.0;
    const ayanamsa = getAyanamsa(time);

    const gmst = SiderealTime(time);
    const lst = (gmst + observer.longitude / 15.0) % 24.0;
    const lstRad = lst * 15.0 * (Math.PI / 180.0);

    const obl = 23.43929111 - 0.013004167 * T - 0.0000001639 * T * T + 0.0000005036 * T * T * T;
    const oblRad = obl * (Math.PI / 180.0);
    const latRad = observer.latitude * (Math.PI / 180.0);

    let lagnaSayana = Math.atan2(Math.cos(lstRad), -(Math.sin(lstRad) * Math.cos(oblRad) + Math.tan(latRad) * Math.sin(oblRad))) * (180.0 / Math.PI);
    if (lagnaSayana < 0) lagnaSayana += 360;

    let lagnaNirayana = lagnaSayana - ayanamsa;
    if (lagnaNirayana < 0) lagnaNirayana += 360;

    let rahuSayana = 125.04452 - 1934.136261 * T + 0.0020708 * T * T + (T * T * T) / 450000;
    rahuSayana = rahuSayana % 360;
    if (rahuSayana < 0) rahuSayana += 360;

    const planets = [
        { id: 'Sun', name: 'सूर्य' },
        { id: 'Moon', name: 'चंद्र' },
        { id: 'Mars', name: 'मंगल' },
        { id: 'Mercury', name: 'बुध' },
        { id: 'Jupiter', name: 'गुरु' },
        { id: 'Venus', name: 'शुक्र' },
        { id: 'Saturn', name: 'शनि' }
    ];

    const timePrev = new AstroTime(new Date(dateObj.getTime() - 86400000));
    const positions = {};

    function getDetails(nirayana) {
      const rashi = Math.floor(nirayana / 30) + 1;
      const rashiName = RASHI_NAMES[rashi - 1];
      const nakshatraExact = nirayana / (360 / 27);
      const nakshatraIndex = Math.floor(nakshatraExact);
      const nakshatraName = NAK_NAMES[nakshatraIndex];
      const fraction = nakshatraExact - nakshatraIndex;
      const charan = Math.floor(fraction * 4) + 1;
      const d9Data = getD9Rashi(nirayana);

      return { rashi, rashiName, nakshatraName, charan, nirayana, d9: d9Data.name, d9RashiNum: d9Data.rashiNum };
    }

    positions['lagna'] = { id: 'lagna', name: 'लग्न', ...getDetails(lagnaNirayana) };

    for (const p of planets) {
      const vec = GeoVector(p.id, time, true);
      const ecl = Ecliptic(vec);
      let nirayana = ecl.elon - ayanamsa;
      if (nirayana < 0) nirayana += 360;

      const vecPrev = GeoVector(p.id, timePrev, true);
      const eclPrev = Ecliptic(vecPrev);
      let speed = ecl.elon - eclPrev.elon;
      if (speed < -180) speed += 360;
      if (speed > 180) speed -= 360;

      let motion = 'मार्गी';
      if (speed < 0 && p.id !== 'Sun' && p.id !== 'Moon') motion = 'वक्री';

      positions[p.id.toLowerCase()] = { id: p.id.toLowerCase(), name: p.name, ...getDetails(nirayana), motion };
    }

    let rahuNirayana = rahuSayana - ayanamsa;
    if (rahuNirayana < 0) rahuNirayana += 360;
    positions['rahu'] = { id: 'rahu', name: 'राहु', ...getDetails(rahuNirayana), motion: 'वक्री' };

    const ketuSayana = (rahuSayana + 180) % 360;
    let ketuNirayana = ketuSayana - ayanamsa;
    if (ketuNirayana < 0) ketuNirayana += 360;
    positions['ketu'] = { id: 'ketu', name: 'केतु', ...getDetails(ketuNirayana), motion: 'वक्री' };

    return positions;
}

// Calculate Sarva Ashtakvarga points per house (1 to 12)
function calculateSAV(positions) {
    const BAV_RULES = {
        sun: { sun: [1,2,4,7,8,9,10,11], moon: [3,6,10,11], mars: [1,2,4,7,8,9,10,11], mercury: [3,5,6,9,10,11,12], jupiter: [5,6,9,11], venus: [6,7,12], saturn: [1,2,4,7,8,9,10,11], lagna: [3,4,6,10,11,12] },
        moon: { sun: [3,6,7,8,10,11], moon: [1,3,6,7,10,11], mars: [2,3,5,6,9,10,11], mercury: [1,3,4,5,7,8,10,11], jupiter: [1,4,7,8,10,11,12], venus: [3,4,5,7,9,10,11], saturn: [3,5,6,11], lagna: [3,6,10,11] },
        mars: { sun: [3,5,6,10,11], moon: [3,6,11], mars: [1,2,4,7,8,10,11], mercury: [3,5,6,11], jupiter: [6,10,11,12], venus: [6,8,11,12], saturn: [1,4,7,8,9,10,11], lagna: [1,3,6,10,11] },
        mercury: { sun: [5,6,9,11,12], moon: [2,4,6,8,10,11], mars: [1,2,4,7,8,9,10,11], mercury: [1,3,5,6,9,10,11,12], jupiter: [6,8,11,12], venus: [1,2,3,4,5,8,9,11], saturn: [1,2,4,7,8,9,10,11], lagna: [1,2,4,6,8,10,11] },
        jupiter: { sun: [1,2,3,4,7,8,9,10,11], moon: [2,5,7,9,11], mars: [1,2,4,7,8,10,11], mercury: [1,2,4,5,6,9,10,11], jupiter: [1,2,3,4,7,8,10,11], venus: [2,5,6,9,10,11], saturn: [3,5,6,12], lagna: [1,2,4,5,6,7,9,10,11] },
        venus: { sun: [8,11,12], moon: [1,2,3,4,5,8,9,11,12], mars: [3,5,6,9,11,12], mercury: [3,5,6,9,11], jupiter: [5,8,9,10,11], venus: [1,2,3,4,5,8,9,10,11], saturn: [3,4,5,8,9,10,11], lagna: [1,2,3,4,5,8,9,11] },
        saturn: { sun: [1,2,4,7,8,10,11], moon: [3,6,11], mars: [3,5,6,10,11,12], mercury: [6,8,9,10,11,12], jupiter: [5,6,11,12], venus: [6,11,12], saturn: [3,5,6,11], lagna: [1,3,4,6,10,11] }
    };

    const sav = Array(12).fill(0);
    const pKeys = ['sun', 'moon', 'mars', 'mercury', 'jupiter', 'venus', 'saturn'];
    const refs = ['sun', 'moon', 'mars', 'mercury', 'jupiter', 'venus', 'saturn', 'lagna'];

    const bav = {};
    for (const p of pKeys) {
        const rules = BAV_RULES[p];
        const arr = Array(12).fill(0);
        for (const ref of refs) {
            const refRashi = positions[ref].rashi;
            const houses = rules[ref];
            for (const h of houses) {
                let targetRashi = (refRashi + h - 2) % 12;
                arr[targetRashi] += 1;
            }
        }
        bav[p] = arr;
        for (let i = 0; i < 12; i++) sav[i] += arr[i];
    }
    // SAV = सभी ग्रहों का योग; BAV = प्रत्येक ग्रह का अलग अष्टकवर्ग
    return { sav, bav };
}

// Calculate Sri Pati Bhava Chalit Boundaries
function getSriPatiBoundaries(dateObj, observer, ayanamsa, lagnaNirayana) {
    const time = new AstroTime(dateObj);
    const T = time.tt / 36525.0;

    const gmst = SiderealTime(time);
    const lst = (gmst + observer.longitude / 15.0) % 24.0;
    const lstRad = lst * 15.0 * (Math.PI / 180.0);

    const obl = 23.43929111 - 0.013004167 * T - 0.0000001639 * T * T + 0.0000005036 * T * T * T;
    const oblRad = obl * (Math.PI / 180.0);
    const latRad = observer.latitude * (Math.PI / 180.0);

    // Calculate Midheaven (10th house cusp)
    let mcSayana = Math.atan2(Math.sin(lstRad), Math.cos(lstRad) * Math.cos(oblRad)) * (180.0 / Math.PI);
    if (mcSayana < 0) mcSayana += 360;
    let mcNirayana = mcSayana - ayanamsa;
    if (mcNirayana < 0) mcNirayana += 360;

    function angularDist(a, b) {
        let diff = b - a;
        if (diff < 0) diff += 360;
        return diff;
    }

    const icNirayana = (mcNirayana + 180) % 360;
    const descNirayana = (lagnaNirayana + 180) % 360;

    const quad1 = angularDist(lagnaNirayana, icNirayana); // distance from Asc to IC
    const quad2 = angularDist(icNirayana, descNirayana); // distance from IC to Desc
    const quad3 = angularDist(descNirayana, mcNirayana); // distance from Desc to MC
    const quad4 = angularDist(mcNirayana, lagnaNirayana); // distance from MC to Asc

    const cusps = Array(12).fill(0);
    cusps[0] = lagnaNirayana; // 1H
    cusps[1] = (lagnaNirayana + quad1 / 3) % 360; // 2H
    cusps[2] = (lagnaNirayana + 2 * quad1 / 3) % 360; // 3H

    cusps[3] = icNirayana; // 4H
    cusps[4] = (icNirayana + quad2 / 3) % 360; // 5H
    cusps[5] = (icNirayana + 2 * quad2 / 3) % 360; // 6H

    cusps[6] = descNirayana; // 7H
    cusps[7] = (descNirayana + quad3 / 3) % 360; // 8H
    cusps[8] = (descNirayana + 2 * quad3 / 3) % 360; // 9H

    cusps[9] = mcNirayana; // 10H
    cusps[10] = (mcNirayana + quad4 / 3) % 360; // 11H
    cusps[11] = (mcNirayana + 2 * quad4 / 3) % 360; // 12H

    const boundaries = Array(12).fill(null);

    for (let i = 0; i < 12; i++) {
        const currentCusp = cusps[i];
        const prevCusp = cusps[(i + 11) % 12];
        const nextCusp = cusps[(i + 1) % 12];

        // Start = midpoint of prev and current
        const distPrev = angularDist(prevCusp, currentCusp);
        const start = (prevCusp + distPrev / 2) % 360;

        // End = midpoint of current and next
        const distNext = angularDist(currentCusp, nextCusp);
        const end = (currentCusp + distNext / 2) % 360;

        boundaries[i] = {
            house: i + 1,
            start: start,
            cusp: currentCusp,
            end: end
        };
    }

    return boundaries;
}

function getChalitBhavaForPlanet(lon, boundaries) {
    for (let i = 0; i < 12; i++) {
        const h = boundaries[i];
        if (h.start < h.end) {
            if (lon >= h.start && lon < h.end) return h.house;
        } else {
            // crosses 360 boundary
            if (lon >= h.start || lon < h.end) return h.house;
        }
    }
    return 1; // fallback
}

function getActiveDashaChain(dateObj, moonNirayana) {
    const DASHA_LORDS = ['केतु', 'शुक्र', 'सूर्य', 'चंद्र', 'मंगल', 'राहु', 'गुरु', 'शनि', 'बुध'];
    const DASHA_YEARS = [7, 20, 6, 10, 7, 18, 16, 19, 17];
    const TOTAL_YEARS = 120;
    const DAYS_PER_YEAR = 365.2425;

    const nakshatraExact = moonNirayana / (360 / 27);
    const nakshatraIndex = Math.floor(nakshatraExact);
    const passedFraction = nakshatraExact - nakshatraIndex;

    const startingLordIndex = nakshatraIndex % 9;
    const passedYears = DASHA_YEARS[startingLordIndex] * passedFraction;

    const birthTimeMs = dateObj.getTime();
    const fullStartMs = birthTimeMs - (passedYears * DAYS_PER_YEAR * 86400000);
    const targetMs = Date.now();

    const chain = [];

    function findActive(startMs, totalDays, currentLordIndex, level, maxLevel) {
        if (level > maxLevel) return;
        let currentMs = startMs;
        for (let i = 0; i < 9; i++) {
            const subLordIndex = (currentLordIndex + i) % 9;
            const subDays = totalDays * (DASHA_YEARS[subLordIndex] / TOTAL_YEARS);
            const endMs = currentMs + (subDays * 86400000);

            if (targetMs >= currentMs && targetMs < endMs) {
                const endStr = new Date(endMs).toISOString().split('T')[0]; // Just YYYY-MM-DD
                chain.push(`${DASHA_LORDS[subLordIndex]} (ends: ${endStr})`);
                findActive(currentMs, subDays, subLordIndex, level + 1, maxLevel);
                return;
            }
            currentMs = endMs;
        }
    }

    let currentMahadashaMs = fullStartMs;
    for (let i = 0; i < 9; i++) {
        const lordIndex = (startingLordIndex + i) % 9;
        const mahadashaDays = DASHA_YEARS[lordIndex] * DAYS_PER_YEAR;
        const endMs = currentMahadashaMs + (mahadashaDays * 86400000);

        if (targetMs >= currentMahadashaMs && targetMs < endMs) {
            const endStr = new Date(endMs).toISOString().split('T')[0];
            chain.push(`${DASHA_LORDS[lordIndex]} (ends: ${endStr})`);
            findActive(currentMahadashaMs, mahadashaDays, lordIndex, 2, 5);
            break;
        }
        currentMahadashaMs = endMs;
    }

    return chain;
}

export function calculateAstrologyData(year, month, day, hour, minute, latitude = 0, longitude = 0, timezoneOffset = 0) {
    if (!year || !month || !day) throw new Error("Missing date");

    const tzHours = Math.floor(timezoneOffset);
    const tzMinutes = Math.round((timezoneOffset - tzHours) * 60);
    const birthDateObj = new Date(Date.UTC(year, month - 1, day, (hour || 0) - tzHours, (minute || 0) - tzMinutes, 0));

    // 1. Calculate Natal Positions
    const n = getPositions(birthDateObj, latitude, longitude);
    const lagnaRashi = n['lagna'].rashi;
    const moonRashi = n['moon'].rashi;

    // 2. Calculate Transit Positions (Current UTC Date)
    const t = getPositions(new Date(), latitude, longitude);

    // 3. Current Dasha
    const dasha = getActiveDashaChain(birthDateObj, n['moon'].nirayana);

    // 4. Ashtakvarga (SAV)
    const { sav, bav } = calculateSAV(n);

    // Calculate Sri Pati Boundaries for Bhava Chalit
    const observer = new Observer(latitude, longitude, 0);
    const time = new AstroTime(birthDateObj);
    const ayanamsa = getAyanamsa(time);
    const boundaries = getSriPatiBoundaries(birthDateObj, observer, ayanamsa, n['lagna'].nirayana);

    // 5. Assemble AI Optimized Output (Key: Value strings)
    const pKeys = ['sun', 'moon', 'mars', 'mercury', 'jupiter', 'venus', 'saturn', 'rahu', 'ketu'];
    const planetsCSV = pKeys.map(k => {
        const np = n[k];
        const tp = t[k];
        const bhavL = ((np.rashi - lagnaRashi + 12) % 12) + 1;
        const gL = ((tp.rashi - lagnaRashi + 12) % 12) + 1;
        const gM = ((tp.rashi - moonRashi + 12) % 12) + 1;

        const rashiAwastha = getRashiAwastha(k, np.rashi, np.nirayana % 30);
        const d9Awastha = getRashiAwastha(k, np.d9RashiNum, 15); // Use 15 degrees as a dummy middle value for D9 dignity calculations
        const chalitBhav = getChalitBhavaForPlanet(np.nirayana, boundaries);

        return `name: ${np.name}, degree: ${np.nirayana.toFixed(2)}°, rashi: ${np.rashiName}, bhav: ${bhavL}, chalit_bhav: ${chalitBhav}, rashi_awastha: ${rashiAwastha}, nakshatra: ${np.nakshatraName}, charan: ${np.charan}, motion: ${np.motion}, gochar_rashi: ${tp.rashiName}, gochar_bhav_lagna: ${gL}, gochar_bhav_moon: ${gM}, navamsha_d9_rashi: ${np.d9}, navamsha_d9_awastha: ${d9Awastha}`;
    });

    const RASHI_NAMES = ["मेष", "वृषभ", "मिथुन", "कर्क", "सिंह", "कन्या", "तुला", "वृश्चिक", "धनु", "मकर", "कुंभ", "मीन"];
    const savFormatted = sav.map((points, idx) => `${RASHI_NAMES[idx]}: ${points}`).join(', ');
    const bavFormatted = Object.fromEntries(Object.entries(bav).map(([k, arr]) =>
        [k, arr.map((points, idx) => `${RASHI_NAMES[idx]}: ${points}`).join(', ')]));

    return {
        lagna: `degree: ${n.lagna.nirayana.toFixed(2)}°, rashi: ${n.lagna.rashiName}, nakshatra: ${n.lagna.nakshatraName}, charan: ${n.lagna.charan}, navamsha_d9_rashi: ${n.lagna.d9}`,
        planets: planetsCSV,
        dasha: `mahadasha: ${dasha[0] || ''}, antardasha: ${dasha[1] || ''}, pratyantar: ${dasha[2] || ''}, sukshma: ${dasha[3] || ''}, pran: ${dasha[4] || ''}`,
        ashtakvarga: savFormatted,
        ashtakvarga_bav: bavFormatted
    };
}
