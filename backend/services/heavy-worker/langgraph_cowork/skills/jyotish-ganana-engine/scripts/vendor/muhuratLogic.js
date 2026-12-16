import { AstroTime, Observer, Equator, Ecliptic } from 'astronomy-engine';
import { getPlanetaryPositions, getAyanamsa, toNirayana } from './astroLogic.js';
import { getRashiFromName } from './nameToRashi.js';
import { findShubhLagnasForDate } from './lagnaLogic.js';

// Helper to calculate minimal Nirayana positions specifically for Muhurat
function getMuhuratPlanets(dateObj, lat, lon) {
    const positions = getPlanetaryPositions(dateObj, lat, lon);
    return positions;
}

// 1. खरमास (Kharmas) / मलमास Check
// Sun in Sagittarius (धनु - 9) or Pisces (मीन - 12)
function checkKharmas(sunNirayana) {
    const sunRashi = Math.floor(sunNirayana / 30) + 1;
    if (sunRashi === 9 || sunRashi === 12) {
        return { isKharmas: true, reason: `सूर्य ${sunRashi === 9 ? 'धनु' : 'मीन'} राशि (खरमास) में है` };
    }
    return { isKharmas: false, reason: 'सूर्य गोचर शुभ है' };
}

// 2. गुरु और शुक्र अस्त (Combustion) Check
function checkCombustion(sunNirayana, jupNirayana, venNirayana) {
    let diffJup = Math.abs(sunNirayana - jupNirayana);
    if (diffJup > 180) diffJup = 360 - diffJup;

    let diffVen = Math.abs(sunNirayana - venNirayana);
    if (diffVen > 180) diffVen = 360 - diffVen;

    let isJupAst = diffJup < 11; // गुरु 11 डिग्री पर अस्त होता है
    let isVenAst = diffVen < 10; // शुक्र लगभग 10 डिग्री पर अस्त होता है

    let reason = [];
    if (isJupAst) reason.push('गुरु अस्त है');
    if (isVenAst) reason.push('शुक्र अस्त है');

    return {
        isAst: isJupAst || isVenAst,
        reason: reason.length > 0 ? reason.join(' और ') : 'गुरु और शुक्र उदित हैं'
    };
}

// 3. शुभ नक्षत्र Check
// "रोहिणी", "मृगशिरा", "मघा", "उत्तरा फाल्गुनी", "हस्त", "स्वाति", "मूल", "उत्तराषाढ़ा", "उत्तरा भाद्रपद", "रेवती", "अनुराधा"
const SHUBH_NAKSHATRAS = [4, 5, 10, 12, 13, 15, 19, 21, 26, 27, 17];
function checkNakshatra(moonNirayana) {
    const nakshatraIndex = Math.floor(moonNirayana / (360 / 27)) + 1; // 1-based
    const nakshatraNames = ["अश्विनी", "भरणी", "कृत्तिका", "रोहिणी", "मृगशिरा", "आर्द्रा", "पुनर्वसु", "पुष्य", "आश्लेषा", "मघा", "पूर्वा फाल्गुनी", "उत्तरा फाल्गुनी", "हस्त", "चित्रा", "स्वाति", "विशाखा", "अनुराधा", "ज्येष्ठा", "मूल", "पूर्वाषाढ़ा", "उत्तराषाढ़ा", "श्रवण", "धनिष्ठा", "शतभिषा", "पूर्वा भाद्रपद", "उत्तरा भाद्रपद", "रेवती"];

    const isShubh = SHUBH_NAKSHATRAS.includes(nakshatraIndex);
    return {
        isShubh,
        nakshatraName: nakshatraNames[nakshatraIndex - 1],
        reason: isShubh ? 'विवाह के लिए शुभ नक्षत्र है' : 'विवाह के लिए त्याज्य नक्षत्र है'
    };
}

// 4. वर्जित तिथियां Check
function checkTithi(sunNirayana, moonNirayana) {
    let diff = moonNirayana - sunNirayana;
    if (diff < 0) diff += 360;

    const tithiDecimal = diff / 12;
    const tithiIndex = Math.floor(tithiDecimal) + 1; // 1 to 30

    const tithiNames = [
        "प्रतिपदा", "द्वितीया", "तृतीया", "चतुर्थी", "पंचमी", "षष्ठी", "सप्तमी", "अष्टमी", "नवमी", "दशमी", "एकादशी", "द्वादशी", "त्रयोदशी", "चतुर्दशी", "पूर्णिमा",
        "प्रतिपदा", "द्वितीया", "तृतीया", "चतुर्थी", "पंचमी", "षष्ठी", "सप्तमी", "अष्टमी", "नवमी", "दशमी", "एकादशी", "द्वादशी", "त्रयोदशी", "चतुर्दशी", "अमावस्या"
    ];

    // रिक्ता (4, 9, 14, 19, 24, 29) और अमावस्या (30) वर्जित हैं
    const riktaTithis = [4, 9, 14, 19, 24, 29];
    const amavasya = 30;

    let isShubh = true;
    let reason = 'शुभ तिथि';

    if (riktaTithis.includes(tithiIndex)) {
        isShubh = false;
        reason = 'रिक्ता तिथि वर्जित है';
    } else if (tithiIndex === amavasya) {
        isShubh = false;
        reason = 'अमावस्या तिथि वर्जित है';
    }

    return {
        isShubh,
        tithiName: tithiNames[tithiIndex - 1],
        reason
    };
}

// 5. भद्रा (विष्टि करण) Check
function checkBhadra(sunNirayana, moonNirayana) {
    let diff = moonNirayana - sunNirayana;
    if (diff < 0) diff += 360;

    const karanaDecimal = diff / 6;
    const karanaIndex = Math.floor(karanaDecimal) + 1; // 1 to 60

    // भद्रा occurs on specific Karanas: 8, 15, 22, 29, 36, 43, 50, 57
    const bhadraKaranas = [8, 15, 22, 29, 36, 43, 50, 57];
    const isBhadra = bhadraKaranas.includes(karanaIndex);

    return {
        isBhadra,
        reason: isBhadra ? 'भद्रा (विष्टि करण) काल है, विवाह वर्जित' : 'भद्रा नहीं है'
    };
}

// 6. त्रिबल शुद्धि (Tribal Shuddhi)
// गोचर में जन्म राशि से गिनती
function checkTribalShuddhi(boyRashi, girlRashi, sunRashiGochara, jupRashiGochara, moonRashiGochara) {
    function countRashi(from, to) {
        let count = to - from + 1;
        if (count <= 0) count += 12;
        return count;
    }

    // लड़के के लिए सूर्य बल (3, 6, 10, 11 उत्तम)
    let boySunBal = countRashi(boyRashi, sunRashiGochara);
    let isBoySunShubh = [3, 6, 10, 11].includes(boySunBal);

    // लड़की के लिए गुरु बल (2, 5, 7, 9, 11 उत्तम)
    let girlJupBal = countRashi(girlRashi, jupRashiGochara);
    let isGirlJupShubh = [2, 5, 7, 9, 11].includes(girlJupBal);

    // दोनों के लिए चंद्र बल (4, 8, 12 त्याज्य)
    let boyMoonBal = countRashi(boyRashi, moonRashiGochara);
    let isBoyMoonShubh = ![4, 8, 12].includes(boyMoonBal);

    let girlMoonBal = countRashi(girlRashi, moonRashiGochara);
    let isGirlMoonShubh = ![4, 8, 12].includes(girlMoonBal);

    let score = 0;
    let details = [];

    if (isBoySunShubh) { score += 20; details.push('वर का सूर्य बल उत्तम है'); } else { details.push('वर का सूर्य बल कमजोर है'); }
    if (isGirlJupShubh) { score += 30; details.push('कन्या का गुरु बल उत्तम है'); } else { details.push('कन्या का गुरु बल कमजोर है'); }
    if (isBoyMoonShubh) { score += 10; details.push('वर का चंद्र बल शुभ है'); } else { details.push('वर का चंद्र बल अशुभ (4/8/12) है'); }
    if (isGirlMoonShubh) { score += 10; details.push('कन्या का चंद्र बल शुभ है'); } else { details.push('कन्या का चंद्र बल अशुभ (4/8/12) है'); }

    return {
        score,
        isBoyMoonShubh,
        isGirlMoonShubh,
        details
    };
}


export async function calculateVivahMuhurat(boyDetails, girlDetails, startDateStr, endDateStr, lat, lon) {
    const startDate = new Date(startDateStr);
    const endDate = new Date(endDateStr);

    if (isNaN(startDate.getTime()) || isNaN(endDate.getTime())) {
        throw new Error("Invalid start or end date.");
    }

    if (endDate < startDate) {
        throw new Error("End date cannot be before start date.");
    }

    // Limit to 180 days max
    const maxDays = 180;
    const diffTime = Math.abs(endDate - startDate);
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    const actualEndDate = diffDays > maxDays ? new Date(startDate.getTime() + (maxDays - 1) * 24 * 60 * 60 * 1000) : endDate;

    let results = [];

    // Resolve Rashis (either from provided birth details or fallback to Name-based calculation)
    let boyRashi = boyDetails.rashiNum;
    if (!boyRashi && boyDetails.year && boyDetails.month && boyDetails.day) {
        // If birth details are provided without precalculated rashi, calculate it
        const boyTime = new Date(Date.UTC(boyDetails.year, boyDetails.month - 1, boyDetails.day, boyDetails.hour || 12, boyDetails.minute || 0));
        const boyPositions = getPlanetaryPositions(boyTime, boyDetails.latitude || lat, boyDetails.longitude || lon);
        boyRashi = boyPositions['Moon'].rashiNum || boyPositions['Moon'].rashi;
    }
    if (!boyRashi) {
        boyRashi = getRashiFromName(boyDetails.name || '').rashiNum;
    }

    let girlRashi = girlDetails.rashiNum;
    if (!girlRashi && girlDetails.year && girlDetails.month && girlDetails.day) {
        // If birth details are provided without precalculated rashi, calculate it
        const girlTime = new Date(Date.UTC(girlDetails.year, girlDetails.month - 1, girlDetails.day, girlDetails.hour || 12, girlDetails.minute || 0));
        const girlPositions = getPlanetaryPositions(girlTime, girlDetails.latitude || lat, girlDetails.longitude || lon);
        girlRashi = girlPositions['Moon'].rashiNum || girlPositions['Moon'].rashi;
    }
    if (!girlRashi) {
        girlRashi = getRashiFromName(girlDetails.name || '').rashiNum;
    }

    let currentDate = new Date(startDate);

    while (currentDate <= actualEndDate) {
        // Create an array of times to check throughout the day to get a more accurate picture of Tithi/Nakshatra changes
        const checkHours = [0, 6, 12, 18]; // Check at 4 points in the day (UTC)

        let dailyScore = 0;
        let color = 'Red';
        let rejectReasons = new Set();
        let acceptReasons = new Set();

        // Find if ANY time in the day is Shubh
        let isAnyTimeShubh = false;
        let bestTribalScore = 0;
        let finalTithi = '';
        let finalNakshatra = '';

        for (const hour of checkHours) {
            const checkDate = new Date(currentDate);
            checkDate.setUTCHours(hour, 0, 0, 0);

            const positions = getMuhuratPlanets(checkDate, lat, lon);

            const sun = positions['sun'];
            const moon = positions['moon'];
            const jup = positions['jupiter'];
            const ven = positions['venus'];

            const kharmas = checkKharmas(sun.nirayana);
            const combustion = checkCombustion(sun.nirayana, jup.nirayana, ven.nirayana);
            const nakshatra = checkNakshatra(moon.nirayana);
            const tithi = checkTithi(sun.nirayana, moon.nirayana);
            const bhadra = checkBhadra(sun.nirayana, moon.nirayana);

            const tribal = checkTribalShuddhi(boyRashi, girlRashi, sun.rashi, jup.rashi, moon.rashi);

            // Record latest tithi/nakshatra for output
            finalTithi = tithi.tithiName;
            finalNakshatra = nakshatra.nakshatraName;

            let currentRejectReasons = [];
            // Major Rejections
            if (kharmas.isKharmas) currentRejectReasons.push(kharmas.reason);
            if (combustion.isAst) currentRejectReasons.push(combustion.reason);
            if (!tithi.isShubh) currentRejectReasons.push(tithi.reason);
            if (bhadra.isBhadra) currentRejectReasons.push(bhadra.reason);
            if (!nakshatra.isShubh) currentRejectReasons.push(nakshatra.reason);
            if (!tribal.isBoyMoonShubh) currentRejectReasons.push('वर का चंद्र गोचर अशुभ है');
            if (!tribal.isGirlMoonShubh) currentRejectReasons.push('कन्या का चंद्र गोचर अशुभ है');

            if (currentRejectReasons.length === 0) {
                isAnyTimeShubh = true;
                bestTribalScore = Math.max(bestTribalScore, tribal.score);
                acceptReasons.add(tithi.reason);
                acceptReasons.add(nakshatra.reason);
                tribal.details.forEach(d => acceptReasons.add(d));
            } else {
                currentRejectReasons.forEach(r => rejectReasons.add(r));
            }
        }

        if (!isAnyTimeShubh) {
            // Deterministic score logic for red days based on how many rules were broken (using set size)
            dailyScore = 40 - (rejectReasons.size * 10);
            if (dailyScore < 0) dailyScore = 0;
            color = 'Red';
        } else {
            // Good to go, calculate score
            dailyScore = 40 + bestTribalScore; // Base 40 + up to 70 from Tribal -> Max 110 (capped at 100)
            if (dailyScore > 100) dailyScore = 100;

            if (dailyScore >= 80) color = 'Green';
            else color = 'Yellow';

            // Clear reject reasons if the day is ultimately marked as Shubh for at least one timing
            rejectReasons.clear();
        }

        let lagnaTimings = [];
        const isoDate = currentDate.toISOString().split('T')[0];
        if (color !== 'Red') {
            lagnaTimings = findShubhLagnasForDate(isoDate, lat, lon);
        }

        results.push({
            date: isoDate,
            score: dailyScore,
            color: color,
            tithi: finalTithi,
            nakshatra: finalNakshatra,
            reasons: rejectReasons.size > 0 ? Array.from(rejectReasons) : Array.from(acceptReasons),
            shubhLagnas: lagnaTimings,
            isRecommended: color !== 'Red'
        });

        currentDate.setDate(currentDate.getDate() + 1);
    }

    return results;
}
