import { AstroTime, Observer, Equator, Ecliptic, SiderealTime, Body } from 'astronomy-engine';

const RASHI_NAMES = ["मेष", "वृषभ", "मिथुन", "कर्क", "सिंह", "कन्या", "तुला", "वृश्चिक", "धनु", "मकर", "कुंभ", "मीन"];
const RASHI_LORDS = ["मंगल", "शुक्र", "बुध", "चंद्र", "सूर्य", "बुध", "शुक्र", "मंगल", "गुरु", "शनि", "शनि", "गुरु"];

// Ensure angle is between 0 and 360
function normalizeAngle(angle) {
    let result = angle % 360.0;
    if (result < 0) result += 360.0;
    return result;
}

// Convert Sayana longitude to Nirayana
function toNirayana(sayanaLon, ayanamsa) {
    return normalizeAngle(sayanaLon - ayanamsa);
}

// Varga Calculation Logic (Parashari Method)
export function calculateVarga(longitude, vargaNum, method = "parashari") {
    // If longitude is missing or null, return null values
    if (longitude === undefined || longitude === null || isNaN(longitude)) {
        return { rashiNum: null, rashiName: null, rashiLord: null, longitudeInVarga: null };
    }

    longitude = normalizeAngle(longitude);
    const signIndex = Math.floor(longitude / 30);
    const degreeInSign = longitude % 30;

    let vargaSignIndex = 0;

    switch (vargaNum) {
        case 1: // D1 (Rasi)
            vargaSignIndex = signIndex;
            break;
        case 2: // D2 (Hora - Parashari)
            if (method === "parashari") {
                const isOddSign = signIndex % 2 === 0; // 0, 2, 4 = Aries, Gemini, Leo (Odd signs in 1-based index)
                if (isOddSign) {
                    vargaSignIndex = degreeInSign <= 15 ? 4 : 3; // Sun (Leo=4) : Moon (Cancer=3)
                } else {
                    vargaSignIndex = degreeInSign <= 15 ? 3 : 4; // Moon (Cancer=3) : Sun (Leo=4)
                }
            } else {
                vargaSignIndex = signIndex;
            }
            break;
        case 3: // D3 (Drekkana - Parashari)
            if (method === "parashari") {
                const decanate = Math.floor(degreeInSign / 10); // 0, 1, 2
                vargaSignIndex = (signIndex + (decanate * 4)) % 12;
            } else {
                vargaSignIndex = signIndex;
            }
            break;
        case 4: // D4 (Chaturthamsha)
            const quarter = Math.floor(degreeInSign / 7.5); // 0, 1, 2, 3
            vargaSignIndex = (signIndex + (quarter * 3)) % 12;
            break;
        case 7: // D7 (Saptamsha)
            const saptamsha = Math.floor(degreeInSign / (30 / 7)); // 0 to 6
            const isOddForD7 = signIndex % 2 === 0;
            vargaSignIndex = isOddForD7 ? (signIndex + saptamsha) % 12 : (signIndex + 6 + saptamsha) % 12;
            break;
        case 9: // D9 (Navamsha)
            const navamsha = Math.floor(degreeInSign / (30 / 9)); // 0 to 8
            const element = signIndex % 4; // 0=Fire, 1=Earth, 2=Air, 3=Water
            let startSignForD9 = 0;
            if (element === 0) startSignForD9 = 0; // Aries
            else if (element === 1) startSignForD9 = 9; // Capricorn
            else if (element === 2) startSignForD9 = 6; // Libra
            else if (element === 3) startSignForD9 = 3; // Cancer
            vargaSignIndex = (startSignForD9 + navamsha) % 12;
            break;
        case 10: // D10 (Dashamsha)
            const dashamsha = Math.floor(degreeInSign / 3); // 0 to 9
            const isOddForD10 = signIndex % 2 === 0;
            vargaSignIndex = isOddForD10 ? (signIndex + dashamsha) % 12 : (signIndex + 8 + dashamsha) % 12;
            break;
        case 12: // D12 (Dwadashamsha)
            const dwadashamsha = Math.floor(degreeInSign / 2.5); // 0 to 11
            vargaSignIndex = (signIndex + dwadashamsha) % 12;
            break;
        case 16: // D16 (Shodashamsha)
            const shodashamsha = Math.floor(degreeInSign / (30 / 16)); // 0 to 15
            let startSignD16 = 0;
            const modalityD16 = signIndex % 3;
            if (modalityD16 === 0) startSignD16 = 0; // Movable -> Aries
            else if (modalityD16 === 1) startSignD16 = 4; // Fixed -> Leo
            else if (modalityD16 === 2) startSignD16 = 8; // Dual -> Sagittarius
            vargaSignIndex = (startSignD16 + shodashamsha) % 12;
            break;
        case 20: // D20 (Vimshamsha)
            const vimshamsha = Math.floor(degreeInSign / 1.5); // 0 to 19
            let startSignD20 = 0;
            const modalityD20 = signIndex % 3;
            if (modalityD20 === 0) startSignD20 = 0; // Movable -> Aries
            else if (modalityD20 === 1) startSignD20 = 8; // Fixed -> Sagittarius
            else if (modalityD20 === 2) startSignD20 = 4; // Dual -> Leo
            vargaSignIndex = (startSignD20 + vimshamsha) % 12;
            break;
        case 24: // D24 (Chaturvimshamsha)
            const chaturvimshamsha = Math.floor(degreeInSign / 1.25); // 0 to 23
            const isOddD24 = signIndex % 2 === 0;
            vargaSignIndex = isOddD24 ? (4 + chaturvimshamsha) % 12 : (3 + chaturvimshamsha) % 12; // Odd -> Leo(4), Even -> Cancer(3)
            break;
        case 27: // D27 (Saptavimshamsha / Bhamsha)
            const bhamsha = Math.floor(degreeInSign / (30 / 27)); // 0 to 26
            const elementD27 = signIndex % 4;
            let startSignD27 = 0;
            if (elementD27 === 0) startSignD27 = 0; // Fire -> Aries
            else if (elementD27 === 1) startSignD27 = 3; // Earth -> Cancer
            else if (elementD27 === 2) startSignD27 = 6; // Air -> Libra
            else if (elementD27 === 3) startSignD27 = 9; // Water -> Capricorn
            vargaSignIndex = (startSignD27 + bhamsha) % 12;
            break;
        case 30: // D30 (Trishamsha - Parashari)
            let trishamshaDeg = degreeInSign;
            const isOddD30 = signIndex % 2 === 0;
            if (isOddD30) {
                if (trishamshaDeg <= 5) vargaSignIndex = 0; // Aries
                else if (trishamshaDeg <= 10) vargaSignIndex = 10; // Aquarius
                else if (trishamshaDeg <= 18) vargaSignIndex = 8; // Sagittarius
                else if (trishamshaDeg <= 25) vargaSignIndex = 2; // Gemini
                else vargaSignIndex = 6; // Libra
            } else {
                if (trishamshaDeg <= 5) vargaSignIndex = 1; // Taurus
                else if (trishamshaDeg <= 12) vargaSignIndex = 5; // Virgo
                else if (trishamshaDeg <= 20) vargaSignIndex = 11; // Pisces
                else if (trishamshaDeg <= 25) vargaSignIndex = 9; // Capricorn
                else vargaSignIndex = 7; // Scorpio
            }
            break;
        case 40: // D40 (Khavedamsha)
            const khavedamsha = Math.floor(degreeInSign / 0.75); // 0 to 39
            const isOddD40 = signIndex % 2 === 0;
            vargaSignIndex = isOddD40 ? (0 + khavedamsha) % 12 : (6 + khavedamsha) % 12; // Odd -> Aries, Even -> Libra
            break;
        case 45: // D45 (Akshavedamsha)
            const akshavedamsha = Math.floor(degreeInSign / (30 / 45)); // 0 to 44
            const modalityD45 = signIndex % 3;
            let startSignD45 = 0;
            if (modalityD45 === 0) startSignD45 = 0; // Movable: Aries
            else if (modalityD45 === 1) startSignD45 = 4; // Fixed: Leo
            else if (modalityD45 === 2) startSignD45 = 8; // Dual: Sagittarius
            vargaSignIndex = (startSignD45 + akshavedamsha) % 12;
            break;
        case 60: // D60 (Shashtiamsha)
            const shashtiamsha = Math.floor(degreeInSign / 0.5); // 0 to 59
            vargaSignIndex = (signIndex + shashtiamsha) % 12;
            break;
        default:
            vargaSignIndex = signIndex;
    }

    return {
        rashiNum: vargaSignIndex + 1,
        rashiName: RASHI_NAMES[vargaSignIndex],
        rashiLord: RASHI_LORDS[vargaSignIndex],
        longitudeInVarga: (degreeInSign * vargaNum) % 30 // Approximate position in the varga sign
    };
}
