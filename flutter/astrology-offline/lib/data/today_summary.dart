// "आज" डैशबोर्ड की गणना — शुद्ध नियम, no Flutter, no database, no clock of its own.
//
// PLAN.md §4 का वादा: एक ज्योतिषी सुबह ऐप खोलकर तीन सवाल पूछता है —
// आज किससे मिलना है, किससे बात नहीं हुई, और इस माह कितनी दक्षिणा आई।
// यह फ़ाइल उन्हीं तीनों का जवाब देती है। स्क्रीन सिर्फ़ दिखाती है;
// "आज" क्या है, यह फैसला यहीं होता है, इसलिए इसे बिना फ़ोन के टेस्ट किया गया है।

import 'client.dart';
import 'consultation.dart';
import 'reminder.dart';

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

/// एक दिन की पूरी तस्वीर: बैठकें, बकाया स्मरण, आगामी स्मरण व जन्मदिन, दक्षिणा।
class TodaySummary {
  const TodaySummary({
    required this.date,
    required this.clientsById,
    required this.todayConsultations,
    required this.dueReminders,
    required this.upcomingReminders,
    required this.upcomingBirthdays,
    required this.monthFeesPaise,
    required this.todayFeesPaise,
  });

  /// जिस स्थानीय दिन के लिए सार बना है (समय 00:00)।
  final DateTime date;

  /// नाम-खोज के लिए: id → जातक। संग्रहीत जातक भी शामिल हैं, क्योंकि
  /// उनकी पुरानी बैठकें आज के सार में आ सकती हैं।
  final Map<int, Client> clientsById;

  /// आज नियोजित/संपन्न बैठकें — नियोजित पहले। रद्द की गई शामिल नहीं।
  final List<Consultation> todayConsultations;

  /// आज तक बकाया स्मरण (अतीत + आज), तिथि-क्रम में। पूर्ण शामिल नहीं।
  final List<Reminder> dueReminders;

  /// अगले [upcomingDays] दिनों के स्मरण (आज शामिल नहीं — वह ऊपर है)।
  final List<Reminder> upcomingReminders;

  /// अगले [upcomingDays] दिनों (आज सहित) में आने वाले जन्मदिन।
  final List<UpcomingBirthday> upcomingBirthdays;

  /// इस माह की दक्षिणा (पैसा), रद्द बैठकें छोड़कर।
  final int monthFeesPaise;

  /// आज की दक्षिणा (पैसा), रद्द बैठकें छोड़कर।
  final int todayFeesPaise;

  /// सक्रिय जातकों की कुल संख्या।
  int get activeClientCount =>
      clientsById.values.where((c) => !c.isArchived).length;

  /// दिन सच में खाली है या नहीं — स्क्रीन खाली-अवस्था का संदेश इसी से तय करती है।
  bool get isQuietDay =>
      todayConsultations.isEmpty &&
      dueReminders.isEmpty &&
      upcomingBirthdays.isEmpty;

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

  /// सार बनाएँ। [consultations] इस माह-से-आज की सूची है (repository से);
  /// फ़िल्टर फिर भी यहाँ दोबारा लगते हैं ताकि कोई भी सूची सुरक्षित रहे।
  static TodaySummary build({
    required DateTime today,
    required List<Client> clients,
    required List<Consultation> consultations,
    required List<Reminder> openReminders,
    int upcomingDays = 7,
  }) {
    final DateTime day = DateTime(today.year, today.month, today.day);
    final String todayKey = dateKey(day);
    final String monthPrefix = todayKey.substring(0, 7); // YYYY-MM
    final DateTime windowEnd = day.add(Duration(days: upcomingDays));

    final Map<int, Client> byId = <int, Client>{
      for (final Client c in clients)
        if (c.id != null) c.id!: c,
    };

    bool live(Consultation c) => c.status != 'cancelled';

    final List<Consultation> todays = consultations
        .where((c) => live(c) && c.heldOn == todayKey)
        .toList();
    // नियोजित पहले, फिर संपन्न — दोनों समूहों में मूल क्रम बना रहता है।
    final List<Consultation> orderedToday = <Consultation>[
      ...todays.where((c) => c.status == 'planned'),
      ...todays.where((c) => c.status != 'planned'),
    ];

    int feeWhere(bool Function(Consultation) test) => consultations
        .where((c) => live(c) && test(c))
        .fold<int>(0, (sum, c) => sum + c.feePaise);

    final List<Reminder> due = <Reminder>[];
    final List<Reminder> upcoming = <Reminder>[];
    for (final Reminder r in openReminders) {
      if (r.isDone) continue;
      final DateTime? dueDate = parseDateKey(r.dueOn);
      if (dueDate == null) continue;
      if (!dueDate.isAfter(day)) {
        due.add(r);
      } else if (!dueDate.isAfter(windowEnd)) {
        upcoming.add(r);
      }
    }
    due.sort(_byDueThenId);
    upcoming.sort(_byDueThenId);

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

    return TodaySummary(
      date: day,
      clientsById: byId,
      todayConsultations: orderedToday,
      dueReminders: due,
      upcomingReminders: upcoming,
      upcomingBirthdays: birthdays,
      monthFeesPaise: feeWhere((c) => c.heldOn.startsWith(monthPrefix)),
      todayFeesPaise: feeWhere((c) => c.heldOn == todayKey),
    );
  }

  static int _byDueThenId(Reminder a, Reminder b) {
    final byDue = a.dueOn.compareTo(b.dueOn);
    if (byDue != 0) return byDue;
    return (a.id ?? 0).compareTo(b.id ?? 0);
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
