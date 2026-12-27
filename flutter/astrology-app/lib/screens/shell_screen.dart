import 'package:flutter/material.dart';

import 'astrologers_screen.dart';
import 'home_screen.dart';
import 'my_appointments_screen.dart';

/// Consultancy-first app shell:
/// 1. परामर्श (Astrologers discovery & slot booking)
/// 2. कुंडली व टूल्स (All Vedic astrology APIs & reports)
/// 3. मेरे अपॉइंटमेंट (Booked sessions, meeting links & reviews)
class ShellScreen extends StatefulWidget {
  const ShellScreen({super.key});

  @override
  State<ShellScreen> createState() => _ShellScreenState();
}

class _ShellScreenState extends State<ShellScreen> {
  int _index = 0;

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: IndexedStack(
        index: _index,
        children: const [
          AstrologersScreen(),
          HomeScreen(),
          MyAppointmentsScreen(),
        ],
      ),
      bottomNavigationBar: DecoratedBox(
        decoration: const BoxDecoration(
          border: Border(top: BorderSide(color: Color(0xFF1E2B45), width: 1)),
        ),
        child: NavigationBar(
          selectedIndex: _index,
          onDestinationSelected: (i) => setState(() => _index = i),
          destinations: const [
            NavigationDestination(
              icon: Icon(Icons.support_agent_outlined),
              selectedIcon: Icon(Icons.support_agent),
              label: 'परामर्श',
            ),
            NavigationDestination(
              icon: Icon(Icons.auto_awesome_outlined),
              selectedIcon: Icon(Icons.auto_awesome),
              label: 'कुंडली व टूल्स',
            ),
            NavigationDestination(
              icon: Icon(Icons.event_note_outlined),
              selectedIcon: Icon(Icons.event_note),
              label: 'अपॉइंटमेंट',
            ),
          ],
        ),
      ),
    );
  }
}
