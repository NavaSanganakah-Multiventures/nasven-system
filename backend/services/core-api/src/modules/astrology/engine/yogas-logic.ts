/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Astrology NASA Module — Classical Parashari Yogas Engine
 * Brihat Parashara Hora Shastra & Phaladeepika Raja/Dhana/Mahapurusha Yogas.
 * Rule 12 compliant: Sub-250 lines modular core.
 */

export interface PlanetaryPositionsMap {
  [planet: string]: {
    rashi: number;
    nirayana: number;
    house?: number;
    name?: string;
  };
}

export interface YogaDescription {
  name: string;
  category: 'Mahapurusha' | 'Raja' | 'Dhana' | 'Viparita' | 'Auspicious';
  planets: string[];
  description: string;
  fruits: string;
  strength: 'High' | 'Medium' | 'Mild';
}

const RASHI_LORDS = [2, 5, 3, 1, 0, 3, 5, 2, 4, 6, 6, 4]; // 0:Sun, 1:Moon, 2:Mars, 3:Merc, 4:Jup, 5:Ven, 6:Sat

function getHouse(planetRashi: number, lagnaRashi: number): number {
  return ((planetRashi - lagnaRashi + 12) % 12) + 1;
}

export function detectParashariYogas(
  planets: PlanetaryPositionsMap,
  lagnaRashi: number
): YogaDescription[] {
  const yogas: YogaDescription[] = [];

  const getH = (p: string) => (planets[p] ? getHouse(planets[p].rashi, lagnaRashi) : 0);
  const getR = (p: string) => (planets[p] ? planets[p].rashi : 0);

  // 1. Pancha Mahapurusha Yogas
  const kendras = [1, 4, 7, 10];

  // Ruchaka (Mars in Aries, Scorpio, Capricorn in Kendra)
  if (kendras.includes(getH('mars')) && [1, 8, 10].includes(getR('mars'))) {
    yogas.push({
      name: 'रुचक महापुरुष योग (Ruchaka Yoga)',
      category: 'Mahapurusha',
      planets: ['Mars'],
      description: 'मंगल अपनी स्वराशि (मेष/वृश्चिक) अथवा उच्च राशि (मकर) में केंद्र भाव में स्थित है।',
      fruits: 'अदम्य साहस, पराक्रम, भूमि-संपत्ति, सेना/पुलिस/प्रशासन में उच्च पद व नेतृत्व क्षमता।',
      strength: 'High',
    });
  }

  // Bhadra (Mercury in Gemini, Virgo in Kendra)
  if (kendras.includes(getH('mercury')) && [3, 6].includes(getR('mercury'))) {
    yogas.push({
      name: 'भद्र महापुरुष योग (Bhadra Yoga)',
      category: 'Mahapurusha',
      planets: ['Mercury'],
      description: 'बुध अपनी स्व/उच्च राशि (मिथुन/कन्या) में केंद्र भाव में स्थित है।',
      fruits: 'तीक्ष्ण बुद्धि, वाकपटुता, व्यापारिक चातुर्य, लेखक, विद्वता एवं दीर्घायु।',
      strength: 'High',
    });
  }

  // Hamsa (Jupiter in Sagittarius, Pisces, Cancer in Kendra)
  if (kendras.includes(getH('jupiter')) && [9, 12, 4].includes(getR('jupiter'))) {
    yogas.push({
      name: 'हंस महापुरुष योग (Hamsa Yoga)',
      category: 'Mahapurusha',
      planets: ['Jupiter'],
      description: 'बृहस्पति अपनी स्व/उच्च राशि (धनु/मीन/कर्क) में केंद्र भाव में स्थित है।',
      fruits: 'परम ज्ञान, आध्यात्मिक उन्नति, समाज में पूज्यनीय प्रतिष्ठा, सात्विक व राजसी सुख।',
      strength: 'High',
    });
  }

  // Malavya (Venus in Taurus, Libra, Pisces in Kendra)
  if (kendras.includes(getH('venus')) && [2, 7, 12].includes(getR('venus'))) {
    yogas.push({
      name: 'मालव्य महापुरुष योग (Malavya Yoga)',
      category: 'Mahapurusha',
      planets: ['Venus'],
      description: 'शुक्र अपनी स्व/उच्च राशि (वृषभ/तुला/मीन) में केंद्र भाव में स्थित है।',
      fruits: 'अकूत भौतिक ऐश्वर्य, कला-सौंदर्य में निपुणता, सुखी वैवाहिक जीवन व वाहन सुख।',
      strength: 'High',
    });
  }

  // Sasa (Saturn in Capricorn, Aquarius, Libra in Kendra)
  if (kendras.includes(getH('saturn')) && [10, 11, 7].includes(getR('saturn'))) {
    yogas.push({
      name: 'शश महापुरुष योग (Sasa Yoga)',
      category: 'Mahapurusha',
      planets: ['Saturn'],
      description: 'शनि अपनी स्व/उच्च राशि (मकर/कुंभ/तुला) में केंद्र भाव में स्थित है।',
      fruits: 'जननायक, दीर्घायु, स्थिर संपत्ति, अनुशासन, राजनीति एवं विशाल जनसमूह का नेतृत्व।',
      strength: 'High',
    });
  }

  // 2. Gaja Kesari Yoga (Jupiter in Kendra from Moon)
  if (planets['jupiter'] && planets['moon']) {
    const jupFromMoon = ((planets['jupiter'].rashi - planets['moon'].rashi + 12) % 12) + 1;
    if ([1, 4, 7, 10].includes(jupFromMoon)) {
      yogas.push({
        name: 'गजकेसरी योग (Gaja Kesari Yoga)',
        category: 'Auspicious',
        planets: ['Jupiter', 'Moon'],
        description: 'चंद्रमा से केंद्र (1, 4, 7, 10) भाव में गुरु स्थित है।',
        fruits: 'यश, कीर्ति, अतुलनीय ऐश्वर्य, उच्च विद्या, निष्कलंक चरित्र एवं शत्रुओं पर विजय।',
        strength: 'High',
      });
    }
  }

  // 3. Budhaditya Yoga (Sun & Mercury conjoined)
  if (planets['sun'] && planets['mercury'] && planets['sun'].rashi === planets['mercury'].rashi) {
    const degreeDiff = Math.abs(planets['sun'].nirayana - planets['mercury'].nirayana);
    const isCombust = degreeDiff < 3.0;
    yogas.push({
      name: 'बुधादित्य योग (Budhaditya Yoga)',
      category: 'Raja',
      planets: ['Sun', 'Mercury'],
      description: `सूर्य और बुध एक ही राशि (${planets['sun'].rashi}) में स्थित हैं${isCombust ? ' (परंतु निकट अस्त)' : ''}।`,
      fruits: 'प्रखर प्रशासनिक क्षमता, बौद्धिक वर्चस्व, सरकारी सम्मान एवं गणित/विज्ञान में प्रवीणता।',
      strength: isCombust ? 'Medium' : 'High',
    });
  }

  // 4. Chandra-Mangal Yoga (Moon & Mars conjoined)
  if (planets['moon'] && planets['mars'] && planets['moon'].rashi === planets['mars'].rashi) {
    yogas.push({
      name: 'चंद्र-मंगल योग (Chandra-Mangal Yoga)',
      category: 'Dhana',
      planets: ['Moon', 'Mars'],
      description: 'चंद्र और मंगल एक ही राशि में स्थित होकर धन योग निर्मित कर रहे हैं।',
      fruits: 'व्यापारिक लाभ, अकूत अचल संपत्ति, वित्तीय सफलता व भौतिक प्रचुरता।',
      strength: 'High',
    });
  }

  // 5. Viparita Raja Yogas (Harsha, Sarala, Vimala)
  // lagnaRashi is 1-based (1..12). RASHI_LORDS is 0-indexed (0..11).
  // House h lord index is ((lagnaRashi - 1) + (h - 1)) % 12
  const lord6 = RASHI_LORDS[(lagnaRashi + 4) % 12];
  const lord8 = RASHI_LORDS[(lagnaRashi + 6) % 12];
  const lord12 = RASHI_LORDS[(lagnaRashi + 10) % 12];

  const planetKeys = ['sun', 'moon', 'mars', 'mercury', 'jupiter', 'venus', 'saturn'];
  const p6 = planetKeys[lord6];
  const p8 = planetKeys[lord8];
  const p12 = planetKeys[lord12];

  if (p6 && [6, 8, 12].includes(getH(p6))) {
    yogas.push({
      name: 'हर्ष विपरीत राजयोग (Harsha Yoga)',
      category: 'Viparita',
      planets: [p6],
      description: 'षष्ठेश त्रिक भाव (6, 8, 12) में स्थित होकर विपरीत राजयोग बना रहा है।',
      fruits: 'कठिनाइयों व संघर्षों के उपरांत अप्रत्याशित सफलता, शत्रु नाश एवं उत्तम स्वास्थ्य।',
      strength: 'Medium',
    });
  }

  if (p8 && [6, 8, 12].includes(getH(p8))) {
    yogas.push({
      name: 'सरल विपरीत राजयोग (Sarala Yoga)',
      category: 'Viparita',
      planets: [p8],
      description: 'अष्टमेश त्रिक भाव (6, 8, 12) में स्थित है।',
      fruits: 'दीर्घायु, निर्भयता, गुप्त विद्याओं का ज्ञान एवं संकटों से रक्षा।',
      strength: 'Medium',
    });
  }

  if (p12 && [6, 8, 12].includes(getH(p12))) {
    yogas.push({
      name: 'विमल विपरीत राजयोग (Vimala Yoga)',
      category: 'Viparita',
      planets: [p12],
      description: 'द्वादशेश त्रिक भाव (6, 8, 12) में स्थित है।',
      fruits: 'पवित्र आचरण, संचित धन, स्वतंत्र विचार एवं आध्यात्मिक समृद्धि।',
      strength: 'Medium',
    });
  }

  // 6. Kendra-Trikona Raja Yoga (Lords of 9 and 10)
  // House 9 lord index: (lagnaRashi - 1 + 8) % 12 = (lagnaRashi + 7) % 12
  // House 10 lord index: (lagnaRashi - 1 + 9) % 12 = (lagnaRashi + 8) % 12
  const lord9 = RASHI_LORDS[(lagnaRashi + 7) % 12];
  const lord10 = RASHI_LORDS[(lagnaRashi + 8) % 12];
  const p9 = planetKeys[lord9];
  const p10 = planetKeys[lord10];

  if (p9 && p10 && p9 !== p10 && planets[p9] && planets[p10]) {
    const isConjunct = planets[p9].rashi === planets[p10].rashi;
    const isMutualAspect = Math.abs(planets[p9].rashi - planets[p10].rashi) === 6;
    if (isConjunct || isMutualAspect) {
      yogas.push({
        name: 'धर्माधर्माधिपति राजयोग (Dharma-Karmadhipati Raja Yoga)',
        category: 'Raja',
        planets: [p9, p10],
        description: `नवमेश (${p9}) और दशमेश (${p10}) का संबंध ${isConjunct ? 'युति' : 'दृष्टि'} द्वारा बन रहा है।`,
        fruits: 'पाराशरी ज्योतिष का सर्वोच्च राजयोग: असाधारण मान-सम्मान, पद, प्रतिष्ठा व स्थायी शासन सत्ता।',
        strength: 'High',
      });
    }
  }

  return yogas;
}
