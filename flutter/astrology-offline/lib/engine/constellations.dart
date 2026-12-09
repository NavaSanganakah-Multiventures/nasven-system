// The constellation layer for the sky map.
//
// Each entry is a set of star-name pairs (lines) plus the stars whose centroid
// anchors the label. The names must exist in `bright_stars.dart`.
//
// The figures are split across two files to stay under the module line cap;
// `constellations` is the union the painters consume.

import 'constellations_extended.dart';

class Constellation {
  const Constellation({
    required this.name,
    required this.lines,
    required this.labelStars,
  });

  final String name;
  final List<List<String>> lines;
  final List<String> labelStars;
}

const List<Constellation> _coreConstellations = <Constellation>[
  Constellation(
    name: 'मृग (Orion)',
    lines: <List<String>>[
      <String>['Betelgeuse', 'Bellatrix'],
      <String>['Betelgeuse', 'Alnitak'],
      <String>['Bellatrix', 'Mintaka'],
      <String>['Mintaka', 'Alnilam'],
      <String>['Alnilam', 'Alnitak'],
      <String>['Alnitak', 'Saiph'],
      <String>['Saiph', 'Rigel'],
      <String>['Rigel', 'Mintaka'],
    ],
    labelStars: <String>['Betelgeuse', 'Rigel'],
  ),
  Constellation(
    name: 'सप्तर्षि (Ursa Major)',
    lines: <List<String>>[
      <String>['Dubhe', 'Merak'],
      <String>['Merak', 'Phecda'],
      <String>['Phecda', 'Megrez'],
      <String>['Megrez', 'Alioth'],
      <String>['Alioth', 'Mizar'],
      <String>['Mizar', 'Alkaid'],
      <String>['Megrez', 'Dubhe'],
    ],
    labelStars: <String>['Dubhe', 'Alkaid'],
  ),
  Constellation(
    name: 'शर्मिष्ठा (Cassiopeia)',
    lines: <List<String>>[
      <String>['Caph', 'Schedar'],
      <String>['Schedar', 'GammaCas'],
      <String>['GammaCas', 'Ruchbah'],
      <String>['Ruchbah', 'Segin'],
    ],
    labelStars: <String>['Schedar'],
  ),
  Constellation(
    name: 'वृश्चिक (Scorpius)',
    lines: <List<String>>[
      <String>['Graffias', 'Dschubba'],
      <String>['Dschubba', 'Antares'],
      <String>['Antares', 'Sargas'],
      <String>['Sargas', 'Shaula'],
      <String>['Shaula', 'Lesath'],
    ],
    labelStars: <String>['Antares'],
  ),
  Constellation(
    name: 'हंस (Cygnus)',
    lines: <List<String>>[
      <String>['Deneb', 'Sadr'],
      <String>['Sadr', 'Gienah'],
      <String>['Sadr', 'DeltaCyg'],
    ],
    labelStars: <String>['Deneb'],
  ),
  Constellation(
    name: 'सिंह (Leo)',
    lines: <List<String>>[
      <String>['Regulus', 'Algieba'],
      <String>['Algieba', 'Zosma'],
      <String>['Zosma', 'Denebola'],
    ],
    labelStars: <String>['Regulus'],
  ),
  Constellation(
    name: 'मिथुन (Gemini)',
    lines: <List<String>>[
      <String>['Castor', 'Pollux'],
      <String>['Castor', 'Mebsuta'],
      <String>['Pollux', 'Alhena'],
    ],
    labelStars: <String>['Castor', 'Pollux'],
  ),
  Constellation(
    name: 'त्रिशंकु (Crux)',
    lines: <List<String>>[
      <String>['Acrux', 'Gacrux'],
      <String>['Mimosa', 'DeltaCru'],
    ],
    labelStars: <String>['Acrux'],
  ),
  Constellation(
    name: 'वीणा (Lyra)',
    lines: <List<String>>[
      <String>['Vega', 'Sheliak'],
      <String>['Sheliak', 'Sulafat'],
      <String>['Sulafat', 'Vega'],
    ],
    labelStars: <String>['Vega'],
  ),
  Constellation(
    name: 'वृषभ (Taurus)',
    lines: <List<String>>[
      <String>['Aldebaran', 'Alcyone'],
      <String>['Alcyone', 'Elnath'],
    ],
    labelStars: <String>['Aldebaran'],
  ),
];

const List<Constellation> constellations = <Constellation>[
  ..._coreConstellations,
  ...extendedConstellations,
];
