// "आज" टैब का नियम — अब सिर्फ़ जन्मदिन (CRM हटने के बाद, v0.11)।
// पंचांग की गणना engine की अपनी है; यहाँ सिर्फ़ सार की तिथि-गणना जाँची गई है।

import 'package:flutter_test/flutter_test.dart';
import 'package:nasven_astrology_offline/data/client.dart';
import 'package:nasven_astrology_offline/data/today_summary.dart';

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

TodaySummary buildFor(
  DateTime today, {
  List<Client> clients = const <Client>[],
}) =>
    TodaySummary.build(today: today, clients: clients);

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
      // clientsById जन्मदिन-टाइल की कुण्डली-खोलने के लिए चाहिए।
      expect(s.clientsById[1]?.name, 'राम');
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
      ]);
      expect(s.upcomingBirthdays, isEmpty);
    });
  });

  test('monthBirthdayCount counts active clients born this month', () {
    final TodaySummary s = buildFor(DateTime(2026, 1, 10), clients: <Client>[
      client(id: 1, dob: '1990-01-15'),
      client(id: 2, dob: '1985-01-28'),
      client(id: 3, dob: '1992-02-02'),
      client(id: 4, dob: '1991-01-05', isArchived: true),
    ]);
    expect(s.monthBirthdayCount, 2);
  });

  test('खाली सार', () {
    final TodaySummary s = buildFor(DateTime(2026, 12, 7, 23, 59));
    expect(s.date, DateTime(2026, 12, 7));
    expect(s.clientsById, isEmpty);
    expect(s.upcomingBirthdays, isEmpty);
  });
}
