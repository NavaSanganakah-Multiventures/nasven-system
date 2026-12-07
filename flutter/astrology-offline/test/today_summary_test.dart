// "आज" डैशबोर्ड का नियम — PLAN.md §4: आज किससे मिलना है, किससे बात नहीं हुई,
// इस माह कितनी दक्षिणा आई। यह सब बिना फ़ोन के, शुद्ध Dart में जाँचा गया है।

import 'package:flutter_test/flutter_test.dart';
import 'package:nasven_astrology_offline/data/client.dart';
import 'package:nasven_astrology_offline/data/consultation.dart';
import 'package:nasven_astrology_offline/data/reminder.dart';
import 'package:nasven_astrology_offline/data/today_summary.dart';
import 'package:nasven_astrology_offline/widgets/today_tiles.dart';

Client client({
  int id = 1,
  String name = 'राम',
  String dob = '1990-01-15',
  bool isArchived = false,
}) =>
    Client(
      id: id,
      name: name,
      dob: dob,
      tob: '10:00:00',
      placeName: 'उज्जैन',
      lat: 23.17,
      lon: 75.78,
      isArchived: isArchived,
      createdAt: '2026-01-01T00:00:00Z',
      updatedAt: '2026-01-01T00:00:00Z',
    );

Consultation consultation({
  int id = 1,
  int clientId = 1,
  required String heldOn,
  String status = 'done',
  int feePaise = 0,
}) =>
    Consultation(
      id: id,
      clientId: clientId,
      heldOn: heldOn,
      status: status,
      feePaise: feePaise,
      createdAt: '2026-01-01T00:00:00Z',
    );

Reminder reminder({
  int id = 1,
  int? clientId = 1,
  required String dueOn,
  bool isDone = false,
}) =>
    Reminder(
      id: id,
      clientId: clientId,
      dueOn: dueOn,
      isDone: isDone,
      createdAt: '2026-01-01T00:00:00Z',
    );

TodaySummary buildFor(
  DateTime today, {
  List<Client> clients = const <Client>[],
  List<Consultation> consultations = const <Consultation>[],
  List<Reminder> reminders = const <Reminder>[],
}) =>
    TodaySummary.build(
      today: today,
      clients: clients,
      consultations: consultations,
      openReminders: reminders,
    );

void main() {
  group('dateKey / parseDateKey', () {
    test('dateKey pads month and day', () {
      expect(TodaySummary.dateKey(DateTime(2026, 12, 7)), '2026-12-07');
      expect(TodaySummary.dateKey(DateTime(2026, 1, 3)), '2026-01-03');
    });

    test('parseDateKey round-trips and rejects impossible dates', () {
      expect(TodaySummary.parseDateKey('2026-12-07'), DateTime(2026, 12, 7));
      for (final String bad in <String>[
        '2026-02-30', '2026-13-01', '07-12-2026', '', 'कल',
      ]) {
        expect(TodaySummary.parseDateKey(bad), isNull, reason: bad);
      }
    });
  });

  group('आज की बैठक', () {
    final DateTime today = DateTime(2026, 12, 7, 18, 30);

    test('केवल आज की, रद्द रहित बैठकें — नियोजित पहले', () {
      final TodaySummary s = buildFor(today, consultations: <Consultation>[
        consultation(id: 1, heldOn: '2026-12-07', status: 'done'),
        consultation(id: 2, heldOn: '2026-12-07', status: 'planned'),
        consultation(id: 3, heldOn: '2026-12-07', status: 'cancelled'),
        consultation(id: 4, heldOn: '2026-12-06', status: 'planned'),
      ]);
      expect(s.todayConsultations.map((c) => c.id), <int>[2, 1]);
    });

    test('समय चाहे जो हो, दिन स्थानीय तिथि से तय होता है', () {
      final TodaySummary s = buildFor(
        DateTime(2026, 12, 7, 23, 59),
        consultations: <Consultation>[consultation(heldOn: '2026-12-07')],
      );
      expect(s.date, DateTime(2026, 12, 7));
      expect(s.todayConsultations, hasLength(1));
    });
  });

  group('दक्षिणा (पैसा)', () {
    test('माह और आज का योग, रद्द बैठकें छोड़कर', () {
      final TodaySummary s = buildFor(DateTime(2026, 12, 7),
          consultations: <Consultation>[
            consultation(id: 1, heldOn: '2026-12-07', feePaise: 5100),
            consultation(id: 2, heldOn: '2026-12-01', feePaise: 210000),
            consultation(id: 3, heldOn: '2026-12-05', status: 'cancelled', feePaise: 99900),
            consultation(id: 4, heldOn: '2026-11-30', feePaise: 50000),
          ]);
      expect(s.todayFeesPaise, 5100);
      expect(s.monthFeesPaise, 215100);
    });
  });

  group('बकाया और आगामी स्मरण', () {
    final DateTime today = DateTime(2026, 12, 29);

    test('अतीत और आज बकाया में; 7 दिन की सीमा सहित आगामी अलग', () {
      final TodaySummary s = buildFor(today, reminders: <Reminder>[
        reminder(id: 1, dueOn: '2026-12-20'), // बकाया
        reminder(id: 2, dueOn: '2026-12-29'), // आज
        reminder(id: 3, dueOn: '2027-01-05'), // +7 दिन — आगामी
        reminder(id: 4, dueOn: '2027-01-06'), // +8 दिन — बाहर
        reminder(id: 5, dueOn: '2026-12-25', isDone: true), // पूर्ण — बाहर
        reminder(id: 6, dueOn: 'ख़राब-तिथि'), // अमान्य — बाहर, बिना crash
      ]);
      expect(s.dueReminders.map((r) => r.id), <int>[1, 2]);
      expect(s.upcomingReminders.map((r) => r.id), <int>[3]);
    });

    test('बकाया तिथि-क्रम में आता है, चाहे सूची उल्टी हो', () {
      final TodaySummary s = buildFor(today, reminders: <Reminder>[
        reminder(id: 2, dueOn: '2026-12-29'),
        reminder(id: 1, dueOn: '2026-12-20'),
      ]);
      expect(s.dueReminders.map((r) => r.id), <int>[1, 2]);
    });
  });

  group('आगामी जन्मदिन', () {
    test('आज का जन्मदिन उम्र सहित, वर्ष-पार अगले सप्ताह का भी', () {
      final TodaySummary s = buildFor(DateTime(2026, 12, 29), clients: <Client>[
        client(id: 1, name: 'राम', dob: '1990-12-29'),
        client(id: 2, name: 'सीता', dob: '1995-01-02'),
        client(id: 3, name: 'श्याम', dob: '1988-01-20'), // 7-दिन सीमा से बाहर
        client(id: 4, name: 'गीता', dob: '1992-12-30', isArchived: true),
        client(id: 5, name: 'मोहन', dob: 'ख़राब'),
      ]);
      expect(s.upcomingBirthdays, hasLength(2));
      expect(s.upcomingBirthdays[0].clientName, 'राम');
      expect(s.upcomingBirthdays[0].daysFromNow, 0);
      expect(s.upcomingBirthdays[0].turningAge, 36);
      expect(s.upcomingBirthdays[1].clientName, 'सीता');
      expect(s.upcomingBirthdays[1].date, DateTime(2027, 1, 2));
      expect(s.upcomingBirthdays[1].turningAge, 32);
      expect(s.activeClientCount, 4);
    });

    test('29 फ़रवरी का जन्मदिन गैर-अधिवर्ष में 28 फ़रवरी को', () {
      final TodaySummary s = buildFor(DateTime(2027, 2, 25), clients: <Client>[
        client(id: 1, dob: '2000-02-29'),
      ]);
      expect(s.upcomingBirthdays, hasLength(1));
      expect(s.upcomingBirthdays.single.date, DateTime(2027, 2, 28));
      expect(s.upcomingBirthdays.single.turningAge, 27);
    });

    test('बीता हुआ जन्मदिन अगले वर्ष में गिना जाता है', () {
      final TodaySummary s = buildFor(DateTime(2026, 12, 29), clients: <Client>[
        client(id: 1, dob: '1990-12-28'), // कल बीता — अगला ~364 दिन बाद
      ], reminders: const <Reminder>[]);
      expect(s.upcomingBirthdays, isEmpty);
    });
  });

  group('formatRupees', () {
    test('भारतीय समूहन और पैसा-गोलाई', () {
      expect(formatRupees(0), '₹0');
      expect(formatRupees(5100), '₹51');
      expect(formatRupees(215100), '₹2,151');
      expect(formatRupees(123456789), '₹12,34,568');
    });
  });

  test('पूरी तरह शांत दिन', () {
    final TodaySummary s = buildFor(DateTime(2026, 12, 7));
    expect(s.isQuietDay, isTrue);
    expect(s.activeClientCount, 0);
  });
}
