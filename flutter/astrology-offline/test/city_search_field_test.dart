// The inline search box must show a suggestion and fill the form on tap.

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:nasven_astrology_offline/data/city.dart';
import 'package:nasven_astrology_offline/widgets/city_search_field.dart';

const City _rajkot = City(
  name: 'Rajkot',
  hindiName: '',
  region: 'गुजरात',
  countryCode: 'IN',
  latitude: 22.2916,
  longitude: 70.7932,
  tzOffset: 5.5,
  searchName: 'rajkot',
);

void main() {
  testWidgets('typing shows a suggestion and a tap selects it',
      (WidgetTester tester) async {
    final TextEditingController controller = TextEditingController();
    addTearDown(controller.dispose);
    City? chosen;

    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: ListView(
            padding: const EdgeInsets.all(16),
            children: <Widget>[
              CitySearchField(
                controller: controller,
                search: (String query) async =>
                    query.isEmpty ? const <City>[] : const <City>[_rajkot],
                onSelected: (City city) => chosen = city,
              ),
            ],
          ),
        ),
      ),
    );

    await tester.enterText(find.byType(TextFormField), 'raj');
    await tester.pump(const Duration(milliseconds: 250));
    await tester.pumpAndSettle();

    expect(find.text('Rajkot'), findsOneWidget);

    await tester.tap(find.text('Rajkot'));
    await tester.pumpAndSettle();

    expect(chosen?.name, 'Rajkot');
    expect(controller.text, contains('Rajkot'));
    expect(controller.text, contains('गुजरात'));
  });
}
