/// Curated bright deep-sky object catalog (J2000 equatorial coordinates).
///
/// Only naked-eye or wide-field binocular objects with Vedic / observational
/// significance (Krittika / M45, Pushya / M44, etc.) are included so the sky
/// map stays readable offline without external star catalogues.
class DeepSkyCatalogItem {
  const DeepSkyCatalogItem({
    required this.id,
    required this.nameHindi,
    required this.nameEn,
    required this.kindHindi,
    required this.ra,
    required this.dec,
    required this.magnitude,
  });

  final String id;
  final String nameHindi;
  final String nameEn;
  final String kindHindi;
  final double ra;
  final double dec;
  final double magnitude;
}

const List<DeepSkyCatalogItem> deepSkyCatalog = <DeepSkyCatalogItem>[
  DeepSkyCatalogItem(
    id: 'M45',
    nameHindi: 'कृत्तिका पुंज',
    nameEn: 'Pleiades',
    kindHindi: 'खुला तारा-पुंज',
    ra: 56.75,
    dec: 24.12,
    magnitude: 1.6,
  ),
  DeepSkyCatalogItem(
    id: 'M44',
    nameHindi: 'पुष्य पुंज',
    nameEn: 'Beehive Cluster',
    kindHindi: 'खुला तारा-पुंज',
    ra: 130.10,
    dec: 19.67,
    magnitude: 3.1,
  ),
  DeepSkyCatalogItem(
    id: 'M42',
    nameHindi: 'मृगशीर्ष निहारिका',
    nameEn: 'Orion Nebula',
    kindHindi: 'निहारिका',
    ra: 83.82,
    dec: -5.39,
    magnitude: 4.0,
  ),
  DeepSkyCatalogItem(
    id: 'M31',
    nameHindi: 'देवयानी आकाशगंगा',
    nameEn: 'Andromeda Galaxy',
    kindHindi: 'आकाशगंगा',
    ra: 10.68,
    dec: 41.27,
    magnitude: 3.4,
  ),
  DeepSkyCatalogItem(
    id: 'M7',
    nameHindi: 'मूल-ज्येष्ठा पुंज',
    nameEn: 'Ptolemy Cluster',
    kindHindi: 'खुला तारा-पुंज',
    ra: 268.47,
    dec: -34.79,
    magnitude: 3.3,
  ),
  DeepSkyCatalogItem(
    id: 'M8',
    nameHindi: 'लगून निहारिका',
    nameEn: 'Lagoon Nebula',
    kindHindi: 'निहारिका',
    ra: 270.90,
    dec: -24.38,
    magnitude: 6.0,
  ),
  DeepSkyCatalogItem(
    id: 'M13',
    nameHindi: 'हरक्यूलिस पुंज',
    nameEn: 'Hercules Globular',
    kindHindi: 'गोलाकार पुंज',
    ra: 250.42,
    dec: 36.46,
    magnitude: 5.8,
  ),
  DeepSkyCatalogItem(
    id: 'NGC 5139',
    nameHindi: 'ω सेन्टॉरी',
    nameEn: 'Omega Centauri',
    kindHindi: 'गोलाकार पुंज',
    ra: 201.70,
    dec: -47.48,
    magnitude: 3.7,
  ),
  DeepSkyCatalogItem(
    id: 'M6',
    nameHindi: 'तितली पुंज',
    nameEn: 'Butterfly Cluster',
    kindHindi: 'खुला तारा-पुंज',
    ra: 265.08,
    dec: -32.25,
    magnitude: 4.2,
  ),
  DeepSkyCatalogItem(
    id: 'NGC 869',
    nameHindi: 'h एवं χ परसी',
    nameEn: 'Double Cluster',
    kindHindi: 'द्वैत तारा-पुंज',
    ra: 34.75,
    dec: 57.13,
    magnitude: 3.7,
  ),
];
