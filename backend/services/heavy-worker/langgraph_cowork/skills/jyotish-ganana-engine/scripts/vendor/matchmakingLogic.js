import * as Astronomy from 'astronomy-engine';
import {
    parseISTtoUTC,
    createTopocentricObserver,
    getLahiriAyanamsa
} from './astroEngineCore.js';

const RASHI_NAMES_HINDI = [
    "मेष", "वृषभ", "मिथुन", "कर्क",
    "सिंह", "कन्या", "तुला", "वृश्चिक",
    "धनु", "मकर", "कुंभ", "मीन"
];

const NAKSHATRA_NAMES_HINDI = [
    "अश्विनी", "भरणी", "कृत्तिका", "रोहिणी",
    "मृगशिरा", "आर्द्रा", "पुनर्वसु", "पुष्य",
    "आश्लेषा", "मघा", "पूर्वाफाल्गुनी", "उत्तराफाल्गुनी",
    "हस्त", "चित्रा", "स्वाति", "विशाखा",
    "अनुराधा", "ज्येष्ठा", "मूल", "पूर्वाषाढ़ा",
    "उत्तराषाढ़ा", "श्रवण", "धनिष्ठा", "शतभिषा",
    "पूर्वाभाद्रपद", "उत्तराभाद्रपद", "रेवती"
];

// 0:Sun, 1:Moon, 2:Mars, 3:Mercury, 4:Jupiter, 5:Venus, 6:Saturn
const RASHI_LORDS = [2, 5, 3, 1, 0, 3, 5, 2, 4, 6, 6, 4];
const PLANET_NAMES = ["सूर्य", "चंद्र", "मंगल", "बुध", "गुरु", "शुक्र", "शनि"];

// Graha Maitri Points Matrix (0-6)
// Rows: Boy's Lord, Cols: Girl's Lord
const GRAHA_MAITRI_MATRIX = [
    // Su  Mo  Ma  Me  Ju  Ve  Sa
    [5.0, 5.0, 5.0, 4.0, 5.0, 0.0, 0.0], // Sun
    [5.0, 5.0, 4.0, 1.0, 4.0, 0.5, 0.5], // Moon
    [5.0, 4.0, 5.0, 0.5, 5.0, 3.0, 0.5], // Mars
    [4.0, 1.0, 0.5, 5.0, 3.0, 5.0, 4.0], // Mercury
    [5.0, 4.0, 5.0, 3.0, 5.0, 0.5, 3.0], // Jupiter
    [0.0, 0.5, 3.0, 5.0, 0.5, 5.0, 5.0], // Venus
    [0.0, 0.5, 0.5, 4.0, 3.0, 5.0, 5.0]  // Saturn
];

export function getGrahaMaitriScore(bLord, gLord) {
    return GRAHA_MAITRI_MATRIX[bLord][gLord];
}

// Helper: Calculate Exact Sidereal Moon
export function getSiderealMoon(dateUTC, observer) {
    const time = new Astronomy.AstroTime(dateUTC);
    const vec = Astronomy.GeoVector(Astronomy.Body.Moon, time, true);
    const ecl = Astronomy.Ecliptic(vec);
    const tropicalLon = ecl.elon;
    const ayanamsa = getLahiriAyanamsa(dateUTC);
    let siderealLon = tropicalLon - ayanamsa;
    if (siderealLon < 0) siderealLon += 360;

    const rashi = Math.floor(siderealLon / 30);
    const nakshatra = Math.floor(siderealLon / (360 / 27));

    // Pada calculation (1 to 4)
    // Each nakshatra is 13.333 degrees (13 degrees 20 minutes)
    // Each pada is 3.333 degrees (3 degrees 20 minutes)
    const nakshatraStart = nakshatra * (360 / 27);
    const degreesInNakshatra = siderealLon - nakshatraStart;
    const pada = Math.floor(degreesInNakshatra / (360 / 108)) + 1;

    return {
        longitude: parseFloat(siderealLon.toFixed(4)),
        rashi,
        nakshatra,
        pada
    };
}

// 1. Varna (Max 1)
export function getVarna(bRashi, gRashi) {
    const varnaMap = {
        0: 1, 4: 1, 8: 1, // Kshatriya (1)
        1: 2, 5: 2, 9: 2, // Vaishya (2)
        2: 3, 6: 3, 10: 3, // Shudra (3)
        3: 0, 7: 0, 11: 0  // Brahmin (0 - Highest)
    };
    const bVarna = varnaMap[bRashi];
    const gVarna = varnaMap[gRashi];

    let score = (bVarna <= gVarna) ? 1 : 0;
    return {
        score,
        max: 1,
        hasDosha: false,
        pariharaApplied: false,
        note: score === 1
            ? "लड़के का वर्ण लड़की के वर्ण के समान या उच्च है, अतः यह शुभ है।"
            : "लड़के का वर्ण लड़की के वर्ण से निम्न है, अतः १ अंक प्राप्त नहीं हुआ।"
    };
}

// 2. Vashya (Max 2)
export function getVashya(bRashi, gRashi) {
    const vashyaMap = {
        0: 0, 1: 0, 8: 0, // Quadruped (Aries, Taurus, Sag second half approx)
        2: 1, 5: 1, 6: 1, 10: 1, // Human (Gemini, Virgo, Libra, Aquarius)
        3: 2, 9: 2, 11: 2, // Water (Cancer, Capricorn, Pisces)
        4: 3, // Forest (Leo)
        7: 4  // Insect (Scorpio)
    };
    const bVashya = vashyaMap[bRashi];
    const gVashya = vashyaMap[gRashi];

    let score = 0;
    if (bVashya === gVashya) score = 2;
    else if ((bVashya === 1 && gVashya === 2) || (bVashya === 2 && gVashya === 1)) score = 1;
    else if ((bVashya === 1 && gVashya === 0) || (bVashya === 0 && gVashya === 1)) score = 1;
    else if ((bVashya === 3 && gVashya === 4) || (bVashya === 4 && gVashya === 3)) score = 1;

    return {
        score,
        max: 2,
        hasDosha: false,
        pariharaApplied: false,
        note: score === 2 ? "दोनों की वश्य योनि समान है, उत्तम स्नेह व आकर्षण रहेगा।" : (score === 1 ? "वश्य योनि में आंशिक मित्रता है।" : "वश्य योनि में स्वाभाविक शत्रुता होने के कारण ० अंक प्राप्त हुए हैं।")
    };
}

// 3. Tara (Max 3)
export function getTara(bNak, gNak) {
    const d1 = (gNak - bNak + 27) % 27 + 1;
    const d2 = (bNak - gNak + 27) % 27 + 1;

    let bTara = d1 % 9 || 9;
    let gTara = d2 % 9 || 9;

    const isBad = (t) => [3, 5, 7].includes(t);

    let score = 0;
    if (!isBad(bTara) && !isBad(gTara)) score = 3;
    else if (isBad(bTara) && isBad(gTara)) score = 0;
    else score = 1.5;

    return {
        score,
        max: 3,
        hasDosha: false,
        pariharaApplied: false,
        note: score === 3 ? "तारा कूट अत्यंत शुभ है, दोनों का तारा बल अनुकूल है।" : (score === 1.5 ? "एक का तारा बल शुभ है, जबकि दूसरे का अशुभ। मध्यम फलदायक।" : "दोनों का तारा बल अशुभ (विपत, प्रत्यरी या वध) है। यह तारा दोष है।")
    };
}

// 4. Yoni (Max 4)
export function getYoni(bNak, gNak) {
    const yoniMap = [
        0, 1, 2, 3, 3, 4, 5, 2, 5, 6, 6, 7, 8, 9, 8, 9, 10, 10, 4, 11, 12, 11, 13, 0, 13, 7, 12
    ];
    // 0:Horse, 1:Elephant, 2:Sheep, 3:Serpent, 4:Dog, 5:Cat, 6:Rat, 7:Cow, 8:Buffalo, 9:Tiger, 10:Hare, 11:Monkey, 12:Mongoose, 13:Lion
    const bYoni = yoniMap[bNak];
    const gYoni = yoniMap[gNak];

    const enemyPairs = [
        [0, 8], [1, 13], [2, 11], [3, 12], [4, 10], [5, 6], [7, 9]
    ];

    let isEnemy = enemyPairs.some(pair => (pair[0] === bYoni && pair[1] === gYoni) || (pair[1] === bYoni && pair[0] === gYoni));
    let score = isEnemy ? 0 : (bYoni === gYoni ? 4 : 2);

    return {
        score,
        max: 4,
        hasDosha: score === 0,
        pariharaApplied: false,
        note: score === 4 ? "योनि कूट उत्तम है (समान योनि), शारीरिक व मानसिक तालमेल बेहतरीन रहेगा।" : (score === 2 ? "योनियों में सामान्य मित्रता/समभाव है।" : "योनियों में स्वाभाविक एवं तीव्र शत्रुता है (जैसे गाय-व्याघ्र, सर्प-नेवला)। यह योनि दोष उत्पन्न करता है।")
    };
}

// 5. Graha Maitri (Max 5)
export function getGrahaMaitri(bRashi, gRashi) {
    const bLord = RASHI_LORDS[bRashi];
    const gLord = RASHI_LORDS[gRashi];

    const score = getGrahaMaitriScore(bLord, gLord);

    return {
        score,
        max: 5,
        hasDosha: score <= 1,
        pariharaApplied: false,
        note: score >= 4 ? `राशि स्वामियों (${PLANET_NAMES[bLord]} और ${PLANET_NAMES[gLord]}) में गहरी मित्रता है। वैचारिक तालमेल उत्कृष्ट रहेगा।` : (score > 1 ? `राशि स्वामियों में समभाव (तटस्थता) है।` : `राशि स्वामियों (${PLANET_NAMES[bLord]} और ${PLANET_NAMES[gLord]}) में प्रबल शत्रुता है, जो वैचारिक मतभेद का कारण बन सकती है।`)
    };
}

// 6. Gana (Max 6)
export function getGana(bNak, gNak) {
    const ganaMap = [
        0, 1, 2, 1, 0, 1, 0, 0, 2, 2, 1, 1, 0, 2, 0, 2, 0, 2, 2, 1, 1, 0, 2, 2, 1, 1, 0
    ];
    const bGana = ganaMap[bNak];
    const gGana = ganaMap[gNak];

    let score = 0;
    if (bGana === gGana) score = 6;
    else if ((bGana === 0 && gGana === 1) || (bGana === 1 && gGana === 0)) score = 5;
    else if ((bGana === 2 && gGana === 0) || (bGana === 0 && gGana === 2)) score = 1;
    else if ((bGana === 2 && gGana === 1) || (bGana === 1 && gGana === 2)) score = 0;

    return {
        score,
        max: 6,
        hasDosha: score === 0,
        pariharaApplied: false,
        note: score >= 5 ? "गण अनुकूल है, स्वभाव में उत्तम सामंजस्य रहेगा।" : (score === 1 ? "देव और राक्षस गण का मिलान है, आंशिक अनुकूलता।" : "मनुष्य और राक्षस गण का मिलान है, जो कि महा गण दोष (० अंक) उत्पन्न करता है। स्वभाव में तीव्र विरोध रहेगा।")
    };
}

// 7. Bhakoot (Max 7) - WITH DOSHA PARIHARA
export function getBhakoot(bRashi, gRashi) {
    let dist = (gRashi - bRashi + 12) % 12 + 1;
    if (dist === 1) dist = (bRashi - gRashi + 12) % 12 + 1; // 1-1 case

    let isDosha = (dist === 6 || dist === 8 || dist === 9 || dist === 5 || dist === 12 || dist === 2);
    let doshaType = "";
    if (dist === 6 || dist === 8) doshaType = "षडाष्टक (6-8)";
    if (dist === 9 || dist === 5) doshaType = "नवपंचम (9-5)";
    if (dist === 12 || dist === 2) doshaType = "द्विर्द्वादश (12-2)";

    let score = isDosha ? 0 : 7;
    let pariharaApplied = false;
    let note = "";

    if (!isDosha) {
        note = "भकूट कूट अत्यंत शुभ है। दोनों राशियों में अनुकूल दूरी है (पूर्ण ७ अंक)।";
    } else {
        // Evaluate Parihara
        const bLord = RASHI_LORDS[bRashi];
        const gLord = RASHI_LORDS[gRashi];
        const maitriScore = getGrahaMaitriScore(bLord, gLord);

        if (bLord === gLord) {
            score = 7;
            pariharaApplied = true;
            note = `अशुभ ${doshaType} भकूट होने के बावजूद, दोनों राशियों के स्वामी एक ही ग्रह (${PLANET_NAMES[bLord]}) होने के कारण भकूट दोष का पूर्ण परिहार (Cancellation) हो गया है। अतः पूरे ७ अंक प्राप्त हुए।`;
        } else if (maitriScore >= 4) {
            score = 7;
            pariharaApplied = true;
            note = `अशुभ ${doshaType} भकूट होने के बावजूद, राशि स्वामियों (${PLANET_NAMES[bLord]} व ${PLANET_NAMES[gLord]}) में गहरी मित्रता होने के कारण भकूट दोष का परिहार (Cancellation) हो गया है। पूरे ७ अंक।`;
        } else {
            note = `भकूट अशुभ ${doshaType} दूरी पर है और राशि स्वामियों में मित्रता न होने के कारण यह एक प्रबल भकूट दोष है। ० अंक।`;
        }
    }

    return {
        score,
        max: 7,
        hasDosha: isDosha && !pariharaApplied,
        pariharaApplied,
        note
    };
}

// 8. Nadi (Max 8) - WITH DOSHA PARIHARA
export function getNadi(bMoon, gMoon) {
    const nadiMap = [
        0, 1, 2, 2, 1, 0, 0, 1, 2,
        0, 1, 2, 2, 1, 0, 0, 1, 2,
        0, 1, 2, 2, 1, 0, 0, 1, 2
    ];
    const bNadi = nadiMap[bMoon.nakshatra];
    const gNadi = nadiMap[gMoon.nakshatra];

    const isSameNadi = bNadi === gNadi;
    let score = isSameNadi ? 0 : 8;
    let pariharaApplied = false;
    let note = "";

    if (!isSameNadi) {
        note = "नाड़ी भिन्न है, अतः यह अत्यंत शुभ है (पूर्ण ८ अंक)। संतान और स्वास्थ्य के लिए उत्तम।";
    } else {
        // Parihara Exceptions
        // Rule 1: Same Nakshatra, different Padas
        if (bMoon.nakshatra === gMoon.nakshatra && bMoon.pada !== gMoon.pada) {
            score = 8;
            pariharaApplied = true;
            note = `एक ही नाड़ी होने के बावजूद, दोनों का नक्षत्र समान (${NAKSHATRA_NAMES_HINDI[bMoon.nakshatra]}) परंतु चरण भिन्न होने के कारण नाड़ी दोष का पूर्ण परिहार (Cancellation) हो गया है। पूरे ८ अंक।`;
        }
        // Rule 2: Same Rashi, different Nakshatra
        else if (bMoon.rashi === gMoon.rashi && bMoon.nakshatra !== gMoon.nakshatra) {
            score = 8;
            pariharaApplied = true;
            note = `एक ही नाड़ी होने के बावजूद, दोनों की राशि समान (${RASHI_NAMES_HINDI[bMoon.rashi]}) परंतु नक्षत्र भिन्न होने के कारण नाड़ी दोष का परिहार (Cancellation) हो गया है। पूर्ण ८ अंक।`;
        }
        else {
            note = "दोनों की नाड़ी एक समान है, जो महा नाड़ी दोष (० अंक) उत्पन्न करता है। यह स्वास्थ्य और आनुवंशिक दृष्टि से हानिकारक माना जाता है, तथा इसका कोई परिहार लागू नहीं हो रहा है।";
        }
    }

    return {
        score,
        max: 8,
        hasDosha: isSameNadi && !pariharaApplied,
        pariharaApplied,
        note
    };
}

export function getFinalConclusion(totalScore, kootDetails) {
    if (totalScore < 18) {
        return "कुल अंक १८ से कम होने के कारण यह मिलान ज्योतिषीय दृष्टि से वर्जित (अशुभ) माना जाता है। विवाह की अनुशंसा नहीं की जाती।";
    }

    let warnings = [];
    if (kootDetails.nadi.hasDosha) warnings.push("नाड़ी दोष");
    if (kootDetails.bhakoot.hasDosha) warnings.push("भकूट दोष");
    if (kootDetails.gana.hasDosha) warnings.push("गण दोष");

    let pariharas = [];
    if (kootDetails.nadi.pariharaApplied) pariharas.push("नाड़ी दोष का परिहार");
    if (kootDetails.bhakoot.pariharaApplied) pariharas.push("भकूट दोष का परिहार");

    if (warnings.length > 0) {
        return `कुल अंक (${totalScore}) पर्याप्त हैं, परंतु ${warnings.join(' और ')} उपस्थित होने के कारण यह एक मध्यम मिलान है। किसी विद्वान ज्योतिषी से सूक्ष्म कुण्डली विश्लेषण आवश्यक है।`;
    }

    if (pariharas.length > 0) {
        return `विवाह के लिए यह मिलान अत्यंत शुभ है। यद्यपि प्रारंभिक दोष थे, परंतु ${pariharas.join(' तथा ')} होने के कारण वैवाहिक जीवन में तालमेल और सुख उत्तम रहेगा।`;
    }

    if (totalScore >= 28) {
        return "विवाह के लिए यह मिलान अति उत्तम और भाग्यशाली है। सर्वगुण संपन्न मिलान।";
    }

    return "यह एक अनुकूल और शुभ मिलान है। वैवाहिक जीवन सुखमय रहेगा।";
}

export async function calculateAdvancedAshtakootMilan(boyProfile, girlProfile) {
    const parseProfileDate = (istDateStr) => {
        const [datePart, timePart] = istDateStr.split(', ');
        const [day, month, year] = datePart.split('/').map(Number);
        const [time, modifier] = timePart.split(' ');
        let [hours, minutes, seconds] = time.split(':').map(Number);

        if (modifier.toUpperCase() === 'PM' && hours < 12) hours += 12;
        else if (modifier.toUpperCase() === 'AM' && hours === 12) hours = 0;

        return parseISTtoUTC(year, month, day, hours, minutes, seconds);
    };

    const boyDateUTC = parseProfileDate(boyProfile.dateIST);
    const girlDateUTC = parseProfileDate(girlProfile.dateIST);

    const boyObserver = await createTopocentricObserver(boyProfile.lat, boyProfile.lon);
    const girlObserver = await createTopocentricObserver(girlProfile.lat, girlProfile.lon);

    const boyMoon = getSiderealMoon(boyDateUTC, boyObserver);
    const girlMoon = getSiderealMoon(girlDateUTC, girlObserver);

    const ashtakootScore = {
        varna: getVarna(boyMoon.rashi, girlMoon.rashi),
        vashya: getVashya(boyMoon.rashi, girlMoon.rashi),
        tara: getTara(boyMoon.nakshatra, girlMoon.nakshatra),
        yoni: getYoni(boyMoon.nakshatra, girlMoon.nakshatra),
        grahaMaitri: getGrahaMaitri(boyMoon.rashi, girlMoon.rashi),
        gana: getGana(boyMoon.nakshatra, girlMoon.nakshatra),
        bhakoot: getBhakoot(boyMoon.rashi, girlMoon.rashi),
        nadi: getNadi(boyMoon, girlMoon)
    };

    const totalScore = Object.values(ashtakootScore).reduce((sum, k) => sum + k.score, 0);

    return {
        boyDetails: {
            moonSign: RASHI_NAMES_HINDI[boyMoon.rashi],
            nakshatra: NAKSHATRA_NAMES_HINDI[boyMoon.nakshatra],
            pada: boyMoon.pada
        },
        girlDetails: {
            moonSign: RASHI_NAMES_HINDI[girlMoon.rashi],
            nakshatra: NAKSHATRA_NAMES_HINDI[girlMoon.nakshatra],
            pada: girlMoon.pada
        },
        ashtakootScore,
        totalScore,
        finalConclusion: getFinalConclusion(totalScore, ashtakootScore)
    };
}