import { AstroTime, Observer, GeoVector, Ecliptic, SiderealTime, Body } from 'astronomy-engine';

export function getAyanamsa(time) {
    const T = time.tt / 36525.0;
    return 23.853056 + T * (1.39656 - 0.00009 * T);
}

export function normalizeAngle(angle) {
    let result = angle % 360.0;
    if (result < 0) result += 360.0;
    return result;
}

export function toNirayana(sayanaLon, ayanamsa) {
    return normalizeAngle(sayanaLon - ayanamsa);
}

export function getPlanetaryPositions(dateObj, latitude, longitude) {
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
    let lagnaNirayana = toNirayana(lagnaSayana, ayanamsa);

    let rahuSayana = 125.04452 - 1934.136261 * T + 0.0020708 * T * T + (T * T * T) / 450000;
    let rahuNirayana = toNirayana(rahuSayana, ayanamsa);
    let ketuNirayana = toNirayana(rahuSayana + 180.0, ayanamsa);

    const planets = [
        { id: 'Sun', name: 'सूर्य', obj: Body.Sun },
        { id: 'Moon', name: 'चंद्र', obj: Body.Moon },
        { id: 'Mars', name: 'मंगल', obj: Body.Mars },
        { id: 'Mercury', name: 'बुध', obj: Body.Mercury },
        { id: 'Jupiter', name: 'गुरु', obj: Body.Jupiter },
        { id: 'Venus', name: 'शुक्र', obj: Body.Venus },
        { id: 'Saturn', name: 'शनि', obj: Body.Saturn },
        { id: 'Uranus', name: 'अरुण', obj: Body.Uranus },
        { id: 'Neptune', name: 'वरुण', obj: Body.Neptune },
        { id: 'Pluto', name: 'यम', obj: Body.Pluto }
    ];

    const positions = {};
    const RASHI_NAMES_HINDI = ["मेष", "वृषभ", "मिथुन", "कर्क", "सिंह", "कन्या", "तुला", "वृश्चिक", "धनु", "मकर", "कुंभ", "मीन"];

    function getDetails(nirayana) {
      const rashi = Math.floor(nirayana / 30) + 1;
      const rashiName = RASHI_NAMES_HINDI[rashi - 1];
      return { rashi, rashiName, nirayana };
    }

    positions['lagna'] = { name: 'लग्न', ...getDetails(lagnaNirayana) };
    positions['Ascendant'] = { name: 'लग्न', rashiNum: Math.floor(lagnaNirayana / 30) + 1 };

    for (const p of planets) {
      // भू-केंद्रीय (geocentric) स्पष्ट रेखांश — ज्योतिष का मानक
      const vec = GeoVector(p.obj, time, true);
      const ecl = Ecliptic(vec);
      let nirayana = toNirayana(ecl.elon, ayanamsa);
      positions[p.id.toLowerCase()] = { name: p.name, ...getDetails(nirayana) };
      positions[p.id] = { name: p.name, rashiNum: Math.floor(nirayana / 30) + 1 };
    }

    positions['rahu'] = { name: 'राहु', ...getDetails(rahuNirayana) };
    positions['Rahu'] = { name: 'राहु', rashiNum: Math.floor(rahuNirayana / 30) + 1 };

    positions['ketu'] = { name: 'केतु', ...getDetails(ketuNirayana) };
    positions['Ketu'] = { name: 'केतु', rashiNum: Math.floor(ketuNirayana / 30) + 1 };

    return positions;
}
