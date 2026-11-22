// NASVEN Jyotish — Offline
//
// First run asks the astrologer who he is. After that the app opens straight to
// the client list. No login, no network, nothing leaves the phone.

import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';

import 'data/app_database.dart';
import 'data/chart_repository.dart';
import 'notifications/reminder_sync.dart';
import 'screens/home_shell_screen.dart';
import 'screens/setup_screen.dart';
import 'theme/app_theme.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  // A database that will not open is a startup failure, not a silent one:
  // show it, rather than a black screen the astrologer cannot explain.
  try {
    final profile = await AppDatabase.instance.loadProfile();
    // A chart produced by an older engine build is stale the moment the app
    // updates; flag those rows before any screen can read them.
    await ChartRepository().markStaleForEngineChange();
    // The reminders table is the source of truth; the OS alarm queue is only a
    // cache of it, so it is rebuilt on every start. Not awaited: a notification
    // problem must never look like a database problem to the astrologer.
    unawaited(ReminderSync().run());
    runApp(JyotishApp(hasProfile: profile != null));
  } catch (error) {
    runApp(_StartupFailure(error: error));
  }
}

class _StartupFailure extends StatelessWidget {
  const _StartupFailure({required this.error});

  final Object error;

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      debugShowCheckedModeBanner: false,
      home: Scaffold(
        body: Center(
          child: Padding(
            padding: const EdgeInsets.all(32),
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              children: [
                const Icon(Icons.error_outline, size: 48),
                const SizedBox(height: 16),
                const Text('डेटाबेस खुल नहीं पाया'),
                const SizedBox(height: 8),
                // The detail is for us, not for the astrologer: a raw exception
                // string in a client-facing screen leaks internals.
                Text(
                  kDebugMode ? '$error' : 'कृपया ऐप को बंद कर दोबारा खोलें।',
                  textAlign: TextAlign.center,
                  style: TextStyle(fontSize: 12, color: Theme.of(context).colorScheme.onSurfaceVariant),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class JyotishApp extends StatelessWidget {
  const JyotishApp({super.key, required this.hasProfile});

  final bool hasProfile;

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'NASVEN Jyotish',
      debugShowCheckedModeBanner: false,
      theme: AppTheme.lightTheme,
      darkTheme: AppTheme.darkTheme,
      themeMode: ThemeMode.system,
      initialRoute: hasProfile ? '/home' : '/setup',
      routes: {
        '/setup': (_) => const SetupScreen(),
        '/home': (_) => const HomeShellScreen(),
      },
    );
  }
}
