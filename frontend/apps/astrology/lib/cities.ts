/**
 * NAVASANGANAKAH MULTIVENTURES (OPC) PRIVATE LIMITED | Brand: NASVEN
 * Shared city coordinates for calculation forms (panchang, kundli, muhurat).
 */

export interface CityLocation {
  name: string;
  nameHindi: string;
  lat: number;
  lon: number;
  tz: number;
}

export const POPULAR_CITIES: CityLocation[] = [
  { name: 'New Delhi', nameHindi: 'नई दिल्ली', lat: 28.6139, lon: 77.209, tz: 5.5 },
  { name: 'Varanasi (Kashi)', nameHindi: 'वाराणसी (काशी)', lat: 25.3176, lon: 82.9739, tz: 5.5 },
  { name: 'Ujjain (Mahakal)', nameHindi: 'उज्जैन (महाकाल)', lat: 23.1765, lon: 75.7885, tz: 5.5 },
  { name: 'Ayodhya', nameHindi: 'अयोध्या धाम', lat: 26.7922, lon: 82.1998, tz: 5.5 },
  { name: 'Haridwar', nameHindi: 'हरिद्वार', lat: 29.9457, lon: 78.1642, tz: 5.5 },
  { name: 'Prayagraj (Triveni)', nameHindi: 'प्रयागराज (संगम)', lat: 25.4358, lon: 81.8463, tz: 5.5 },
  { name: 'Mathura', nameHindi: 'मथुरा (श्रीकृष्ण जन्मभूमि)', lat: 27.4924, lon: 77.6737, tz: 5.5 },
  { name: 'Bhopal', nameHindi: 'भोपाल', lat: 23.2599, lon: 77.4126, tz: 5.5 },
  { name: 'Indore', nameHindi: 'इंदौर', lat: 22.7196, lon: 75.8577, tz: 5.5 },
  { name: 'Biaora (Rajgarh)', nameHindi: 'ब्यावरा (राजगढ़)', lat: 23.9167, lon: 76.9167, tz: 5.5 },
  { name: 'Suthaliya (Rajgarh)', nameHindi: 'सुठालिया (राजगढ़)', lat: 23.9833, lon: 77.0167, tz: 5.5 },
  { name: 'Mumbai', nameHindi: 'मुंबई', lat: 19.076, lon: 72.8777, tz: 5.5 },
  { name: 'Kolkata', nameHindi: 'कोलकाता', lat: 22.5726, lon: 88.3639, tz: 5.5 },
  { name: 'Chennai', nameHindi: 'चेन्नई', lat: 13.0827, lon: 80.2707, tz: 5.5 },
  { name: 'Bengaluru', nameHindi: 'बेंगलुरु', lat: 12.9716, lon: 77.5946, tz: 5.5 },
  { name: 'Hyderabad', nameHindi: 'हैदराबाद', lat: 17.385, lon: 78.4867, tz: 5.5 },
  { name: 'Jaipur', nameHindi: 'जयपुर', lat: 26.9124, lon: 75.7873, tz: 5.5 },
  { name: 'Lucknow', nameHindi: 'लखनऊ', lat: 26.8467, lon: 80.9462, tz: 5.5 },
  { name: 'Patna', nameHindi: 'पटना', lat: 25.5941, lon: 85.1376, tz: 5.5 },
  { name: 'Ahmedabad', nameHindi: 'अहमदाबाद', lat: 23.0225, lon: 72.5714, tz: 5.5 },
  { name: 'Pune', nameHindi: 'पुणे', lat: 18.5204, lon: 73.8567, tz: 5.5 },
  { name: 'Nagpur', nameHindi: 'नागपुर', lat: 21.1458, lon: 79.0882, tz: 5.5 },
  { name: 'London (UK)', nameHindi: 'लंदन (UK)', lat: 51.5074, lon: -0.1278, tz: 0 },
  { name: 'New York (USA)', nameHindi: 'न्यूयॉर्क (USA)', lat: 40.7128, lon: -74.006, tz: -5 },
];

export const DEFAULT_CITY = POPULAR_CITIES[0];
