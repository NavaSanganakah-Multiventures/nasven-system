import { getPlanetaryPositions } from './astroLogic.js';

export function parseISTtoUTC(dateString) {
    // Expects "YYYY-MM-DD" or "YYYY-MM-DDTHH:mm:ss"
    const date = new Date(dateString);
    // Subtract 5 hours and 30 minutes to convert IST to UTC
    const utcTime = new Date(date.getTime() - (5.5 * 60 * 60 * 1000));
    return utcTime;
}

export function getBnnPositions(istDateString) {
    const utcDate = parseISTtoUTC(istDateString);
    // Lat and Lon can be 0,0 since Lagna isn't needed for BNN planetary rashi positions
    const positions = getPlanetaryPositions(utcDate, 0, 0);

    // Keep only the 9 core planets
    const bnnPlanets = ['Sun', 'Moon', 'Mars', 'Mercury', 'Jupiter', 'Venus', 'Saturn', 'Rahu', 'Ketu'];
    const result = {};
    for (const p of bnnPlanets) {
        if (positions[p]) {
            result[p] = positions[p].rashiNum; // 1 to 12
        }
    }
    return {
        positions: result,
        fullPositions: positions // For Hindi names and internal reference
    };
}

// BNN logic functions

function getRelationship(rashi1, rashi2) {
    const diff = Math.abs(rashi1 - rashi2);
    // Relationships: Conjunction (0), Trine (4, 8), 7th aspect (6), 2/12 relationship (1, 11)
    if (diff === 0) return "युति (Conjunction)";
    if (diff === 4 || diff === 8) return "त्रिकोण संबंध (1-5-9)";
    if (diff === 6) return "सप्तम दृष्टि (7th)";
    if (diff === 1 || diff === 11) return "2-12 संबंध";
    return null;
}

const bnnYogaDefinitions = [
    {
        planets: ['Jupiter', 'Venus'],
        yogaName: "जीव-धन योग",
        prediction: "जातक के जीवन में अपार धन और सुख-सुविधाओं की प्राप्ति होगी। विवाह के बाद भाग्योदय निश्चित है।"
    },
    {
        planets: ['Saturn', 'Mars'],
        yogaName: "कर्म-बाधा योग",
        prediction: "करियर में बार-बार रुकावटें और संघर्ष देखने को मिलेगा। तकनीकी या इंजीनियरिंग क्षेत्र में सफलता मिल सकती है।"
    },
    {
        planets: ['Saturn', 'Ketu'],
        yogaName: "मोक्ष-कर्म योग",
        prediction: "करियर में आध्यात्मिक झुकाव या वैराग्य रहेगा। पारंपरिक कार्यों से दूर रहकर नए मार्ग खोजने होंगे।"
    },
    {
        planets: ['Mercury', 'Venus'],
        yogaName: "वाणिज्य-धन योग",
        prediction: "व्यापार और वाणिज्य में अपार सफलता प्राप्त होगी। संचार और कला के क्षेत्र से लाभ होगा।"
    },
    {
        planets: ['Jupiter', 'Moon'],
        yogaName: "गजकेसरी योग (BNN)",
        prediction: "समाज में मान-सम्मान, प्रतिष्ठा और माता से विशेष सुख प्राप्त होगा। जातक बुद्धिमान और ज्ञानी होगा।"
    },
    {
        planets: ['Sun', 'Mercury'],
        yogaName: "बुधादित्य योग (BNN)",
        prediction: "बुद्धि तीक्ष्ण होगी, शिक्षा और सरकारी कार्यों में विशेष लाभ मिलेगा। जातक प्रभावशाली वक्ता होगा।"
    }
];

export function getBhriguYogas(istDateString) {
    const { positions, fullPositions } = getBnnPositions(istDateString);
    const bhriguYogas = [];

    const planetaryPositionsFormatted = {};
    for (const p in positions) {
        planetaryPositionsFormatted[p] = fullPositions[p.toLowerCase()].name; // Using name mapped to Hindi or use rashiName
    }
    const rashiPositionsFormatted = {};
    for (const p in positions) {
         rashiPositionsFormatted[p] = fullPositions[p.toLowerCase()].rashiName;
    }

    for (const yogaDef of bnnYogaDefinitions) {
        const p1 = yogaDef.planets[0];
        const p2 = yogaDef.planets[1];

        if (positions[p1] && positions[p2]) {
            const rel = getRelationship(positions[p1], positions[p2]);
            if (rel === "युति (Conjunction)" || rel === "त्रिकोण संबंध (1-5-9)" || rel === "सप्तम दृष्टि (7th)" || rel === "2-12 संबंध") {
                bhriguYogas.push({
                    planetsInvolved: `${fullPositions[p1.toLowerCase()].name} (${p1}) और ${fullPositions[p2.toLowerCase()].name} (${p2})`,
                    relationship: rel,
                    yogaName: yogaDef.yogaName,
                    prediction: yogaDef.prediction
                });
            }
        }
    }

    return {
        planetaryPositions: rashiPositionsFormatted,
        bhriguYogas
    };
}

export function getBhriguTiming(istDateString, targetAge) {
    const { positions, fullPositions } = getBnnPositions(istDateString);

    if (!positions['Jupiter']) {
        throw new Error("Jupiter position not found");
    }

    const natalJupiterRashi = positions['Jupiter']; // 1 to 12

    // Jupiter progresses 1 sign per year.
    // e.g., age 0 (0-1 year) -> same sign as natal Jupiter
    // age 1 (1-2 years) -> next sign
    // Progressed rashi formula:
    let progressedJupiterRashi = (natalJupiterRashi + (targetAge % 12));
    if (progressedJupiterRashi > 12) {
        progressedJupiterRashi -= 12;
    }

    const RASHI_NAMES_HINDI = ["मेष", "वृषभ", "मिथुन", "कर्क", "सिंह", "कन्या", "तुला", "वृश्चिक", "धनु", "मकर", "कुंभ", "मीन"];
    const progressedSignName = RASHI_NAMES_HINDI[progressedJupiterRashi - 1];

    const impactingPlanets = [];

    // Check planets sitting in that progressed sign or its trines (1, 5, 9 from progressed sign)
    for (const p in positions) {
        if (p === 'Jupiter') continue; // Optionally exclude natal Jupiter

        const planetRashi = positions[p];
        const diff = Math.abs(progressedJupiterRashi - planetRashi);

        let relationship = null;
        if (diff === 0) relationship = "युति (Conjunction)";
        else if (diff === 4 || diff === 8) relationship = "त्रिकोण संबंध (1-5-9)";

        if (relationship) {
            impactingPlanets.push({
                planet: fullPositions[p.toLowerCase()].name + ` (${p})`,
                relationship: relationship,
                effect: getPlanetEffect(p)
            });
        }
    }

    // Generate a summary prediction in Hindi
    let prediction = `आयु ${targetAge} वर्ष में प्रोग्रेस्ड गुरु (Jiva Karaka) ${progressedSignName} राशि में गोचर करेगा। `;
    if (impactingPlanets.length > 0) {
        prediction += `इस वर्ष निम्न ग्रहों का प्रभाव जीवन पर रहेगा: ` + impactingPlanets.map(ip => `${ip.planet} (${ip.relationship})`).join(', ') + `। `;
        prediction += `परिणामस्वरूप: ` + impactingPlanets.map(ip => ip.effect).join(' तथा ') + `।`;
    } else {
        prediction += `इस वर्ष किसी विशेष ग्रह का त्रिकोण या युति प्रभाव नहीं है, अतः वर्ष सामान्य और शांतिपूर्ण रहेगा।`;
    }

    return {
        targetAge: targetAge,
        progressedJupiterSign: progressedSignName,
        impactingPlanets: impactingPlanets,
        prediction: prediction
    };
}

function getPlanetEffect(planetEnglish) {
    const effects = {
        'Sun': "मान-सम्मान में वृद्धि, सरकारी या पिता से जुड़े कार्यों में लाभ",
        'Moon': "स्थान परिवर्तन, मानसिक विचार-विमर्श या माता के जीवन में बदलाव",
        'Mars': "अहंकार, ऊर्जा में वृद्धि, भाई से संबंधित घटनाएँ या कोई नई तकनीक का आरम्भ",
        'Mercury': "शिक्षा, नए मित्र, व्यापारिक बुद्धि या कोई नया कौशल सीखना",
        'Venus': "धन लाभ, विवाह या स्त्री से जुड़ी शुभ घटनाएँ, सुख-सुविधाओं में वृद्धि",
        'Saturn': "कर्म क्षेत्र में नई ज़िम्मेदारी, कार्य में मेहनत और स्थिरता",
        'Rahu': "अचानक बड़े बदलाव, भ्रम, विदेश या दूर स्थान से जुड़ी घटनाएँ",
        'Ketu': "आध्यात्मिक झुकाव, वर्तमान स्थिति से वैराग्य या कुछ छूटने का एहसास"
    };
    return effects[planetEnglish] || "";
}

export function getBhriguCareerAndMarriage(istDateString, gender) {
    const { positions, fullPositions } = getBnnPositions(istDateString);

    if (!positions['Saturn']) {
        throw new Error("Saturn position not found");
    }

    const saturnRashi = positions['Saturn'];

    const careerImpactingPlanets = [];
    for (const p in positions) {
        if (p === 'Saturn') continue;
        const diff = Math.abs(saturnRashi - positions[p]);
        if (diff === 0 || diff === 4 || diff === 8) {
             careerImpactingPlanets.push({
                 planet: fullPositions[p.toLowerCase()].name + ` (${p})`,
                 relationship: diff === 0 ? "युति (Conjunction)" : "त्रिकोण संबंध (1-5-9)",
                 effect: getCareerPlanetEffect(p)
             });
        }
    }

    let careerPrediction = `कर्म कारक शनि गोचर और युति के आधार पर: `;
    if (careerImpactingPlanets.length > 0) {
        careerPrediction += `आपके कर्म भाव पर ${careerImpactingPlanets.map(ip => ip.planet).join(', ')} का प्रभाव है। `;
        careerPrediction += `परिणामस्वरूप: ` + careerImpactingPlanets.map(ip => ip.effect).join(' तथा ') + `।`;
    } else {
        careerPrediction += `कर्म भाव पर किसी विशेष ग्रह का त्रिकोण प्रभाव नहीं है। शनि की स्थिति के अनुसार करियर में स्थिरता के लिए निरंतर प्रयास आवश्यक है।`;
    }

    let marriageKaraka = gender === 'female' ? 'Mars' : 'Venus';
    const marriageRashi = positions[marriageKaraka];
    const marriageImpactingPlanets = [];

    for (const p in positions) {
        if (p === marriageKaraka) continue;
        const diff = Math.abs(marriageRashi - positions[p]);
        if (diff === 0 || diff === 4 || diff === 8) {
             marriageImpactingPlanets.push({
                 planet: fullPositions[p.toLowerCase()].name + ` (${p})`,
                 relationship: diff === 0 ? "युति (Conjunction)" : "त्रिकोण संबंध (1-5-9)",
                 effect: getMarriagePlanetEffect(p)
             });
        }
    }

    let marriagePrediction = `विवाह कारक ${gender === 'female' ? 'मंगल' : 'शुक्र'} गोचर और युति के आधार पर: `;
    if (marriageImpactingPlanets.length > 0) {
         marriagePrediction += `विवाह भाव पर ${marriageImpactingPlanets.map(ip => ip.planet).join(', ')} का प्रभाव है। `;
         marriagePrediction += `परिणामस्वरूप: ` + marriageImpactingPlanets.map(ip => ip.effect).join(' तथा ') + `।`;
    } else {
         marriagePrediction += `विवाह भाव पर किसी विशेष ग्रह का त्रिकोण प्रभाव नहीं है, अतः वैवाहिक जीवन सामान्य रहेगा।`;
    }

    return {
        career: {
            karaka: 'शनि (Saturn)',
            impactingPlanets: careerImpactingPlanets,
            prediction: careerPrediction
        },
        marriage: {
            karaka: gender === 'female' ? 'मंगल (Mars)' : 'शुक्र (Venus)',
            impactingPlanets: marriageImpactingPlanets,
            prediction: marriagePrediction
        }
    };
}

function getCareerPlanetEffect(planet) {
    const effects = {
        'Sun': "सरकारी नौकरी या उच्च पद पर आसीन होने की प्रबल संभावना",
        'Moon': "यात्रा, विदेश यात्रा या जलीय क्षेत्र से जुड़े कार्य में सफलता",
        'Mars': "तकनीकी, पुलिस, सेना या ऊर्जावान कार्यों से लाभ",
        'Mercury': "वाणिज्य, व्यापार, संचार या लेखा क्षेत्र में सफलता",
        'Jupiter': "शिक्षा, न्याय, धर्म या परामर्श के क्षेत्र में सफलता",
        'Venus': "कला, सौंदर्य, विलासिता या महिलाओं से संबंधित व्यवसाय में लाभ",
        'Rahu': "तकनीकी, विदेश, रहस्यमय या गैर-पारंपरिक कार्य क्षेत्र",
        'Ketu': "आध्यात्मिक, कंप्यूटर, या गुप्त विद्या से जुड़े कार्य"
    };
    return effects[planet] || "";
}

function getMarriagePlanetEffect(planet) {
    const effects = {
        'Sun': "जीवनसाथी उच्च पदस्थ, स्वाभिमानी और प्रतिष्ठित होगा",
        'Moon': "जीवनसाथी भावुक, संवेदनशील और सुंदर होगा",
        'Mars': "जीवनसाथी ऊर्जावान, क्रोधी और तकनीकी क्षेत्र से जुड़ा होगा",
        'Mercury': "जीवनसाथी युवा, हंसमुख और बुद्धिमान होगा",
        'Jupiter': "जीवनसाथी ज्ञानी, धार्मिक और अच्छी सलाह देने वाला होगा",
        'Venus': "जीवनसाथी सुंदर, कलात्मक और विलासिता पसंद होगा",
        'Saturn': "जीवनसाथी परिपक्व, कर्मठ और आयु में बड़ा हो सकता है",
        'Rahu': "विवाह में गैर-पारंपरिक या अलग पृष्ठभूमि से जुड़ाव हो सकता है",
        'Ketu': "जीवनसाथी आध्यात्मिक, अंतर्मुखी और शांत स्वभाव का होगा"
    };
    return effects[planet] || "";
}
