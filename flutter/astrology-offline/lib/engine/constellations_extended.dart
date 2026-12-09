// Additional naked-eye constellations for the sky map.
//
// Kept apart from `constellations.dart` so each file stays under the 250-line
// module cap. Star names must exist in `bright_stars.dart`;
// `test/constellation_catalog_test.dart` enforces that.

import 'constellations.dart';

// The import cycle with `constellations.dart` is type-only: this list is a
// compile-time constant and never reads the union, so there is no init order.
const List<Constellation> extendedConstellations = <Constellation>[
  Constellation(
    name: 'मेष (Aries)',
    lines: <List<String>>[
      <String>['Hamal', 'Sheratan'],
      <String>['Sheratan', 'Mesarthim'],
      <String>['Hamal', 'Botein'],
    ],
    labelStars: <String>['Hamal', 'Sheratan'],
  ),
  Constellation(
    name: 'कर्क (Cancer)',
    lines: <List<String>>[
      <String>['Asellus Borealis', 'Asellus Australis'],
      <String>['Asellus Australis', 'Acubens'],
      <String>['Tarf', 'Asellus Australis'],
    ],
    labelStars: <String>['Asellus Australis', 'Tarf'],
  ),
  Constellation(
    name: 'कन्या (Virgo)',
    lines: <List<String>>[
      <String>['Spica', 'Heze'],
      <String>['Heze', 'Vindemiatrix'],
      <String>['Spica', 'Porrima'],
      <String>['Porrima', 'Zaniah'],
      <String>['Zaniah', 'Zavijava'],
    ],
    labelStars: <String>['Spica', 'Porrima'],
  ),
  Constellation(
    name: 'तुला (Libra)',
    lines: <List<String>>[
      <String>['Zubenelgenubi', 'Zubeneschamali'],
      <String>['Zubenelgenubi', 'Brachium'],
      <String>['Zubeneschamali', 'Zubenelhakrabi'],
      <String>['Brachium', 'Zubenelhakrabi'],
    ],
    labelStars: <String>['Zubenelgenubi', 'Zubeneschamali'],
  ),
  Constellation(
    name: 'धनु (Sagittarius)',
    lines: <List<String>>[
      <String>['Alnasl', 'Kaus Media'],
      <String>['Kaus Media', 'Kaus Australis'],
      <String>['Kaus Australis', 'Ascella'],
      <String>['Ascella', 'Nunki'],
      <String>['Nunki', 'Kaus Borealis'],
      <String>['Kaus Borealis', 'Alnasl'],
      <String>['Kaus Media', 'Kaus Borealis'],
      <String>['Rukbat', 'Arkab Prior'],
      <String>['Rukbat', 'Arkab Posterior'],
      <String>['Arkab Prior', 'Arkab Posterior'],
    ],
    labelStars: <String>['Kaus Media', 'Nunki'],
  ),
  Constellation(
    name: 'मकर (Capricorn)',
    lines: <List<String>>[
      <String>['Algedi', 'Dabih'],
      <String>['Algedi', 'Deneb Algedi'],
      <String>['Dabih', 'Deneb Algedi'],
      <String>['Deneb Algedi', 'Nashira'],
    ],
    labelStars: <String>['Algedi', 'Deneb Algedi'],
  ),
  Constellation(
    name: 'कुम्भ (Aquarius)',
    lines: <List<String>>[
      <String>['Sadalmelik', 'Sadalsuud'],
      <String>['Sadalsuud', 'Albali'],
      <String>['Sadalsuud', 'Sadachbia'],
      <String>['Sadachbia', 'Skat'],
    ],
    labelStars: <String>['Sadalmelik', 'Sadachbia'],
  ),
  Constellation(
    name: 'मीन (Pisces)',
    lines: <List<String>>[
      <String>['Alrescha', 'Alpherg'],
      <String>['Alrescha', 'Torcular'],
      <String>['Alrescha', 'IotaPsc'],
      <String>['Fumalsamakah', 'GammaPsc'],
      <String>['GammaPsc', 'ThetaPsc'],
      <String>['ThetaPsc', 'IotaPsc'],
      <String>['IotaPsc', 'LambdaPsc'],
      <String>['LambdaPsc', 'KappaPsc'],
      <String>['KappaPsc', 'Fumalsamakah'],
    ],
    labelStars: <String>['Alrescha', 'Fumalsamakah'],
  ),
  Constellation(
    name: 'लघु सप्तर्षि (Ursa Minor)',
    lines: <List<String>>[
      <String>['Polaris', 'Yildun'],
      <String>['Yildun', 'Pherkad'],
      <String>['Pherkad', 'Kochab'],
    ],
    labelStars: <String>['Polaris', 'Kochab'],
  ),
  Constellation(
    name: 'महाश्वान (Canis Major)',
    lines: <List<String>>[
      <String>['Mirzam', 'Sirius'],
      <String>['Sirius', 'Muliphein'],
      <String>['Muliphein', 'Wezen'],
      <String>['Wezen', 'Adhara'],
      <String>['Wezen', 'Aludra'],
    ],
    labelStars: <String>['Sirius', 'Wezen'],
  ),
  Constellation(
    name: 'लघुश्वान (Canis Minor)',
    lines: <List<String>>[
      <String>['Procyon', 'Gomeisa'],
    ],
    labelStars: <String>['Procyon', 'Gomeisa'],
  ),
  Constellation(
    name: 'उच्चैःश्रवा (Pegasus)',
    lines: <List<String>>[
      <String>['Alpheratz', 'Algenib'],
      <String>['Algenib', 'Markab'],
      <String>['Markab', 'Scheat'],
      <String>['Scheat', 'Alpheratz'],
      <String>['Markab', 'Homam'],
      <String>['Homam', 'Matar'],
      <String>['Matar', 'Enif'],
    ],
    labelStars: <String>['Markab', 'Scheat'],
  ),
  Constellation(
    name: 'ग्वाला (Bootes)',
    lines: <List<String>>[
      <String>['Arcturus', 'Izar'],
      <String>['Izar', 'Nekkar'],
      <String>['Nekkar', 'Seginus'],
      <String>['Seginus', 'Arcturus'],
      <String>['Arcturus', 'Muphrid'],
    ],
    labelStars: <String>['Arcturus', 'Izar'],
  ),
  Constellation(
    name: 'मुकुट (Corona Borealis)',
    lines: <List<String>>[
      <String>['Alphecca', 'Nusakan'],
    ],
    labelStars: <String>['Alphecca', 'Nusakan'],
  ),
  Constellation(
    name: 'गरुड़ (Aquila)',
    lines: <List<String>>[
      <String>['Altair', 'Tarazed'],
      <String>['Altair', 'Alshain'],
    ],
    labelStars: <String>['Altair', 'Tarazed'],
  ),
];
