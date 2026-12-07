// "आज" टैब की गणना — शुद्ध नियम, no Flutter, no database, no clock of its own.
//
// CRM हटाने के बाद (schema v3) इस सार में सिर्फ़ वही है जो जन्म-डेटा से
// बनता है: अगले कुछ दिनों के जन्मदिन। पंचांग स्क्रीन खुद निकालती है
// (engine/panchang.dart) — वह यहाँ नहीं है क्योंकि वह गणना है, सार नहीं।
// स्क्रीन सिर्फ़ दिखाती है; "आज" क्या है, यह फैसला यहीं होता है, इसलिए
// इसे बिना फ़ोन के टेस्ट किया गया है।

import 'client.dart';

/// किसी जातक का अगला जन्मदिन, [TodaySummary] के भीतर दिखाने के लिए।
class UpcomingBirthday {
  const UpcomingBirthday({
    required this.clientId,
    required this.clientName,
    required this.date,
    required this.turningAge,
    required this.daysFromNow,
  });

  final int clientId;
  final String clientName;

  /// अगला जन्मदिन (स्थानीय तिथि, समय 00:00)।
  final DateTime date;

  /// इस जन्मदिन पर जातक कितने वर्ष का होगा।
  final int turningAge;

  /// आज से कितने दिन बाद (0 = आज)।
  final int daysFromNow;
}

/// एक दिन की तस्वीर: आज की तिथि और अगले दिनों के जन्मदिन।
class TodaySummary {
  const TodaySummary({
    required this.date,
    required this.clientsById,
    required this.upcomingBirthdays,
    required this.monthBirthdayCount,
  });

  /// जिस स्थानीय दिन के लिए सार बना है (समय 00:00)।
  final DateTime date;

  /// नाम-खोज के लिए: id → जातक।
  final Map<int, Client> clientsById;

  /// अगले [upcomingDays] दिनों (आज सहित) में आने वाले जन्मदिन।
  final List<UpcomingBirthday> upcomingBirthdays;

  /// इस माह में जन्मदिन रखने वाले सक्रिय जातकों की गिनती (दिखाने के लिए)।
  final int monthBirthdayCount;

  /// `YYYY-MM-DD` — डेटाबेस में तिथियाँ इसी रूप में रहती हैं (schema.sql)।
  static String dateKey(DateTime value) {
    final m = value.month.toString().padLeft(2, '0');
    final d = value.day.toString().padLeft(2, '0');
    return '${value.year}-$m-$d';
  }

  /// `YYYY-MM-DD` को स्थानीय तिथि में बदलें; अमान्य मान पर null, कभी throw नहीं.
  /// `DateTime(2026, 2, 30)` चुपचाप मार्च बना देता है — वह यहाँ पकड़ा जाता है।
  static DateTime? parseDateKey(String value) {
    final match = RegExp(r'^(\d{4})-(\d{2})-(\d{2})$').firstMatch(value.trim());
    if (match == null) return null;
    final year = int.parse(match.group(1)!);
    final month = int.parse(match.group(2)!);
    final day = int.parse(match.group(3)!);
    if (month < 1 || month > 12 || day < 1 || day > 31) return null;
    final parsed = DateTime(year, month, day);
    if (parsed.year != year || parsed.month != month || parsed.day != day) {
      return null;
    }
    return parsed;
  }

  /// सार बनाएँ। जन्मदिन सिर्फ़ सक्रिय (non-archived) जातकों के गिने जाते हैं।
  static TodaySummary build({
    required DateTime today,
    required List<Client> clients,
    int upcomingDays = 7,
  }) {
    final DateTime day = DateTime(today.year, today.month, today.day);

    final Map<int, Client> byId = <int, Client>{
      for (final Client c in clients)
        if (c.id != null) c.id!: c,
    };

    final List<UpcomingBirthday> birthdays = <UpcomingBirthday>[];
    for (final Client c in clients) {
      if (c.isArchived || c.id == null) continue;
      final DateTime? dob = parseDateKey(c.dob);
      if (dob == null) continue;
      final DateTime next = _nextBirthday(dob, day);
      final int days = next.difference(day).inDays;
      if (days < 0 || days > upcomingDays) continue;
      birthdays.add(UpcomingBirthday(
        clientId: c.id!,
        clientName: c.name,
        date: next,
        turningAge: next.year - dob.year,
        daysFromNow: days,
      ));
    }
    birthdays.sort((a, b) {
      final byDate = a.date.compareTo(b.date);
      return byDate != 0 ? byDate : a.clientName.compareTo(b.clientName);
    });

    final int monthCount = clients
        .where((Client c) =>
            !c.isArchived && (parseDateKey(c.dob)?.month ?? -1) == day.month)
        .length;

    return TodaySummary(
      date: day,
      clientsById: byId,
      upcomingBirthdays: birthdays,
      monthBirthdayCount: monthCount,
    );
  }

  /// [from] के बाद (या उसी दिन) आने वाला जन्मदिन। 29 फ़रवरी का जन्मदिन
  /// अगले अधिवर्ष न होने पर 28 फ़रवरी को मनाया जाता है — `DateTime` का
  /// 1 मार्च में लुढ़कना यहाँ रोका गया है।
  static DateTime _nextBirthday(DateTime dob, DateTime from) {
    DateTime inYear(int year) {
      int day = dob.day;
      if (dob.month == 2 && day == 29 && !_isLeapYear(year)) day = 28;
      return DateTime(year, dob.month, day);
    }

    final DateTime thisYear = inYear(from.year);
    final DateTime fromDay = DateTime(from.year, from.month, from.day);
    return thisYear.isBefore(fromDay) ? inYear(from.year + 1) : thisYear;
  }

  static bool _isLeapYear(int year) =>
      (year % 4 == 0 && year % 100 != 0) || year % 400 == 0;
}
