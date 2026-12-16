export function getRashiFromName(name) {
    if (!name || name.trim() === '') return { rashiNum: 1, rashiName: 'मेष' }; // Fallback

    const firstChar = name.trim().charAt(0).toLowerCase();

    // Mapping based on Avakahada Chakra / Namakshar (Supporting both English and Hindi characters)
    const rashiMap = {
        'a': { rashiNum: 1, rashiName: 'मेष' }, // chu, che, cho, la, li, lu, le, lo, a
        'l': { rashiNum: 1, rashiName: 'मेष' },
        'अ': { rashiNum: 1, rashiName: 'मेष' },
        'ल': { rashiNum: 1, rashiName: 'मेष' },
        'च': { rashiNum: 1, rashiName: 'मेष' },

        'i': { rashiNum: 2, rashiName: 'वृषभ' }, // e, u, a, o, wa, wee, woo, we, wo
        'u': { rashiNum: 2, rashiName: 'वृषभ' },
        'v': { rashiNum: 2, rashiName: 'वृषभ' },
        'w': { rashiNum: 2, rashiName: 'वृषभ' },
        'इ': { rashiNum: 2, rashiName: 'वृषभ' },
        'उ': { rashiNum: 2, rashiName: 'वृषभ' },
        'व': { rashiNum: 2, rashiName: 'वृषभ' },

        'k': { rashiNum: 3, rashiName: 'मिथुन' }, // ka, ki, ku, gha, d, chha, ke, ko, ha
        'g': { rashiNum: 3, rashiName: 'मिथुन' },
        'c': { rashiNum: 3, rashiName: 'मिथुन' }, // chha
        'क': { rashiNum: 3, rashiName: 'मिथुन' },
        'छ': { rashiNum: 3, rashiName: 'मिथुन' },
        'घ': { rashiNum: 3, rashiName: 'मिथुन' },

        'h': { rashiNum: 4, rashiName: 'कर्क' }, // hi, hu, he, ho, da, di, du, de, do
        'd': { rashiNum: 4, rashiName: 'कर्क' },
        'ह': { rashiNum: 4, rashiName: 'कर्क' },
        'ड': { rashiNum: 4, rashiName: 'कर्क' },

        'm': { rashiNum: 5, rashiName: 'सिंह' }, // ma, mi, mu, me, mo, ta, ti, tu, te
        't': { rashiNum: 5, rashiName: 'सिंह' },
        'म': { rashiNum: 5, rashiName: 'सिंह' },
        'ट': { rashiNum: 5, rashiName: 'सिंह' },

        'p': { rashiNum: 6, rashiName: 'कन्या' }, // to, pa, pi, pu, sha, na, tha, pe, po
        'प': { rashiNum: 6, rashiName: 'कन्या' },
        'ठ': { rashiNum: 6, rashiName: 'कन्या' },

        'r': { rashiNum: 7, rashiName: 'तुला' }, // ra, ri, ru, re, ro, ta, ti, tu, te
        'र': { rashiNum: 7, rashiName: 'तुला' },
        'त': { rashiNum: 7, rashiName: 'तुला' },

        'n': { rashiNum: 8, rashiName: 'वृश्चिक' }, // to, na, ni, nu, ne, no, ya, yi, yu
        'y': { rashiNum: 8, rashiName: 'वृश्चिक' },
        'न': { rashiNum: 8, rashiName: 'वृश्चिक' },
        'य': { rashiNum: 8, rashiName: 'वृश्चिक' },

        'b': { rashiNum: 9, rashiName: 'धनु' }, // ye, yo, bha, bhi, bhu, dha, pha, dha, bhe
        'भ': { rashiNum: 9, rashiName: 'धनु' },
        'ध': { rashiNum: 9, rashiName: 'धनु' },
        'फ': { rashiNum: 9, rashiName: 'धनु' },
        'ब': { rashiNum: 9, rashiName: 'धनु' },

        'j': { rashiNum: 10, rashiName: 'मकर' }, // bho, ja, ji, khi, khu, khe, kho, ga, gi
        'ज': { rashiNum: 10, rashiName: 'मकर' },
        'ख': { rashiNum: 10, rashiName: 'मकर' },
        'ग': { rashiNum: 10, rashiName: 'मकर' },

        's': { rashiNum: 11, rashiName: 'कुंभ' }, // gu, ge, go, sa, si, su, se, so, da
        'स': { rashiNum: 11, rashiName: 'कुंभ' },
        'श': { rashiNum: 11, rashiName: 'कुंभ' },
        'ष': { rashiNum: 11, rashiName: 'कुंभ' },
        'द': { rashiNum: 11, rashiName: 'कुंभ' },

        'f': { rashiNum: 12, rashiName: 'मीन' }, // di, du, th, jh, yn, de, do, cha, chi
        'थ': { rashiNum: 12, rashiName: 'मीन' },
        'झ': { rashiNum: 12, rashiName: 'मीन' },
        'ञ': { rashiNum: 12, rashiName: 'मीन' },
        'च': { rashiNum: 12, rashiName: 'मीन' } // changed from 'द' to 'च' mapping to Pisces since 'cha, chi'
    };

    return rashiMap[firstChar] || { rashiNum: 1, rashiName: 'मेष' }; // Default if no match
}
