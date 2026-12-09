/// Birth place + moment shared by kundli, panchang and matchmaking tools.
class City {
  const City(this.name, this.nameHindi, this.lat, this.lon, this.tz);

  final String name;
  final String nameHindi;
  final double lat;
  final double lon;
  final double tz;
}

/// Same list as astrology.nasven.com (frontend/apps/astrology/lib/cities.ts).
const kPopularCities = <City>[
  City('New Delhi', 'नई दिल्ली', 28.6139, 77.209, 5.5),
  City('Varanasi (Kashi)', 'वाराणसी (काशी)', 25.3176, 82.9739, 5.5),
  City('Ujjain (Mahakal)', 'उज्जैन (महाकाल)', 23.1765, 75.7885, 5.5),
  City('Ayodhya', 'अयोध्या', 26.7922, 82.1998, 5.5),
  City('Haridwar', 'हरिद्वार', 29.9457, 78.1642, 5.5),
  City('Prayagraj (Triveni)', 'प्रयागराज (त्रिवेनी)', 25.4358, 81.8463, 5.5),
  City('Mathura', 'मथुरा', 27.4924, 77.6737, 5.5),
  City('Bhopal', 'भोपाल', 23.2599, 77.4126, 5.5),
  City('Indore', 'इंदौर', 22.7196, 75.8577, 5.5),
  City('Biaora (Rajgarh)', 'ब्यावरा (राजगढ़)', 23.9167, 76.9167, 5.5),
  City('Suthaliya (Rajgarh)', 'सुथलिया (राजगढ़)', 23.9833, 77.0167, 5.5),
  City('Mumbai', 'मुंबई', 19.076, 72.8777, 5.5),
  City('Kolkata', 'कोलकाता', 22.5726, 88.3639, 5.5),
  City('Chennai', 'चेन्नई', 13.0827, 80.2707, 5.5),
  City('Bengaluru', 'बेंगलुरु', 12.9716, 77.5946, 5.5),
  City('Hyderabad', 'हैदराबाद', 17.385, 78.4867, 5.5),
  City('Jaipur', 'जयपुर', 26.9124, 75.7873, 5.5),
  City('Lucknow', 'लखनऊ', 26.8467, 80.9462, 5.5),
  City('Patna', 'पटना', 25.5941, 85.1376, 5.5),
  City('Ahmedabad', 'अहमदाबाद', 23.0225, 72.5714, 5.5),
  City('Pune', 'पुणे', 18.5204, 73.8567, 5.5),
  City('Nagpur', 'नागपुर', 21.1458, 79.0882, 5.5),
  City('London (UK)', 'लंदन (UK)', 51.5074, -0.1278, 0),
  City('New York (USA)', 'न्यूयॉर्क (USA)', 40.7128, -74.006, -5),
];

/// A birth moment resolved against a [City].
class BirthDetails {
  const BirthDetails({
    required this.name,
    required this.date, // yyyy-MM-dd
    required this.time, // HH:mm (24h)
    required this.city,
  });

  final String name;
  final String date;
  final String time;
  final City city;

  int get year => int.parse(date.split('-')[0]);
  int get month => int.parse(date.split('-')[1]);
  int get day => int.parse(date.split('-')[2]);
  int get hour => int.parse(time.split(':')[0]);
  int get minute => int.parse(time.split(':')[1]);

  /// The reference matchmaking API takes IST strings like
  /// "15/06/1995, 10:30:00 AM" (engine/matchmaking-logic parseProfileDateIST).
  String get dateIST {
    final h12 = hour % 12 == 0 ? 12 : hour % 12;
    final ampm = hour >= 12 ? 'PM' : 'AM';
    String two(int n) => n.toString().padLeft(2, '0');
    return '${two(day)}/${two(month)}/$year, ${two(h12)}:${two(minute)}:00 $ampm';
  }

  Map<String, dynamic> toApiBody() => {
        'year': year,
        'month': month,
        'day': day,
        'hour': hour,
        'minute': minute,
        'timezoneOffset': city.tz,
        'latitude': city.lat,
        'longitude': city.lon,
      };
}
