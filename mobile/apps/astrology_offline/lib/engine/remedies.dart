// उपाय — classical remedies per graha.
//
// These are the traditional prescriptions (gemstone, mantra, rudraksha, daan,
// day and deity) that a jyotishi hands to a client. The app only states them;
// it never tells anyone to buy or wear anything without their astrologer.

class Remedy {
  const Remedy({
    required this.grahaId,
    required this.grahaHindi,
    required this.gemstone,
    required this.gemstoneUpRatna,
    required this.metal,
    required this.mantra,
    required this.japaCount,
    required this.rudraksha,
    required this.daan,
    required this.day,
    required this.deity,
    required this.colour,
  });

  final String grahaId;
  final String grahaHindi;
  final String gemstone;
  final String gemstoneUpRatna;
  final String metal;
  final String mantra;
  final String japaCount;
  final String rudraksha;
  final String daan;
  final String day;
  final String deity;
  final String colour;
}

const List<Remedy> remedies = <Remedy>[
  Remedy(
    grahaId: 'sun', grahaHindi: 'सूर्य', gemstone: 'माणिक्य (Ruby)',
    gemstoneUpRatna: 'सूर्यकांत / लाल पद्मराग', metal: 'ताम्र / स्वर्ण',
    mantra: 'ॐ ह्रां ह्रीं ह्रौं सः सूर्याय नमः', japaCount: '7,000',
    rudraksha: '1 मुखी', daan: 'गेहूँ, गुड़, ताम्र, लाल वस्त्र',
    day: 'रविवार', deity: 'सूर्य नारायण / शिव', colour: 'लाल / केसरिया',
  ),
  Remedy(
    grahaId: 'moon', grahaHindi: 'चन्द्र', gemstone: 'मोती (Pearl)',
    gemstoneUpRatna: 'चन्द्रकांत', metal: 'चाँदी',
    mantra: 'ॐ श्रां श्रीं श्रौं सः चन्द्रमसे नमः', japaCount: '11,000',
    rudraksha: '2 मुखी', daan: 'चावल, दूध, चाँदी, श्वेत वस्त्र',
    day: 'सोमवार', deity: 'शिव / पार्वती', colour: 'श्वेत',
  ),
  Remedy(
    grahaId: 'mars', grahaHindi: 'मंगल', gemstone: 'मूँगा (Red Coral)',
    gemstoneUpRatna: 'लाल प्रवाल', metal: 'ताम्र / स्वर्ण',
    mantra: 'ॐ क्रां क्रीं क्रौं सः भौमाय नमः', japaCount: '10,000',
    rudraksha: '3 मुखी', daan: 'मसूर, गुड़, ताम्र, लाल वस्त्र',
    day: 'मंगलवार', deity: 'हनुमान / कार्तिकेय', colour: 'लाल',
  ),
  Remedy(
    grahaId: 'mercury', grahaHindi: 'बुध', gemstone: 'पन्ना (Emerald)',
    gemstoneUpRatna: 'हरा पुखराज', metal: 'काँसा / स्वर्ण',
    mantra: 'ॐ ब्रां ब्रीं ब्रौं सः बुधाय नमः', japaCount: '9,000',
    rudraksha: '4 मुखी', daan: 'हरी मूँग, तिल, काँसा, हरा वस्त्र',
    day: 'बुधवार', deity: 'विष्णु / गणेश', colour: 'हरा',
  ),
  Remedy(
    grahaId: 'jupiter', grahaHindi: 'गुरु', gemstone: 'पुखराज (Yellow Sapphire)',
    gemstoneUpRatna: 'सुनहला पुखराज', metal: 'स्वर्ण',
    mantra: 'ॐ ग्रां ग्रीं ग्रौं सः गुरवे नमः', japaCount: '19,000',
    rudraksha: '5 मुखी', daan: 'चना दाल, हल्दी, स्वर्ण, पीला वस्त्र',
    day: 'गुरुवार', deity: 'बृहस्पति / विष्णु', colour: 'पीला',
  ),
  Remedy(
    grahaId: 'venus', grahaHindi: 'शुक्र', gemstone: 'हीरा (Diamond)',
    gemstoneUpRatna: 'सफ़ेद पुखराज / ओपल', metal: 'चाँदी / प्लेटिनम',
    mantra: 'ॐ द्रां द्रीं द्रौं सः शुक्राय नमः', japaCount: '16,000',
    rudraksha: '6 मुखी', daan: 'दही, घी, चाँदी, श्वेत वस्त्र',
    day: 'शुक्रवार', deity: 'लक्ष्मी', colour: 'श्वेत',
  ),
  Remedy(
    grahaId: 'saturn', grahaHindi: 'शनि', gemstone: 'नीलम (Blue Sapphire)',
    gemstoneUpRatna: 'लाजवर्त / नीलम', metal: 'लोहा / पंचधातु',
    mantra: 'ॐ प्रां प्रीं प्रौं सः शनैश्चराय नमः', japaCount: '23,000',
    rudraksha: '7 मुखी', daan: 'काली उड़द, तेल, लोहा, काला वस्त्र',
    day: 'शनिवार', deity: 'शनि देव / हनुमान', colour: 'काला / नीला',
  ),
  Remedy(
    grahaId: 'rahu', grahaHindi: 'राहु', gemstone: 'गोमेद (Hessonite)',
    gemstoneUpRatna: 'काला तुर्की', metal: 'सीसा / पंचधातु',
    mantra: 'ॐ भ्रां भ्रीं भ्रौं सः राहवे नमः', japaCount: '18,000',
    rudraksha: '8 मुखी', daan: 'काला तिल, नारियल, कम्बल',
    day: 'शनिवार', deity: 'दुर्गा', colour: 'धुआँरा / नीला',
  ),
  Remedy(
    grahaId: 'ketu', grahaHindi: 'केतु', gemstone: 'लहसुनिया (Cat\u2019s Eye)',
    gemstoneUpRatna: 'वैदूर्य', metal: 'पंचधातु',
    mantra: 'ॐ स्रां स्रीं स्रौं सः केतवे नमः', japaCount: '17,000',
    rudraksha: '9 मुखी', daan: 'तील, कम्बल, दो रंग का वस्त्र',
    day: 'मंगलवार', deity: 'गणेश', colour: 'धुआँरा',
  ),
];

Remedy remedyFor(String grahaId) =>
    remedies.firstWhere((Remedy r) => r.grahaId == grahaId, orElse: () => remedies.first);
