// NASVEN Jyotish — Offline
//
// First run asks the astrologer who he is. After that the app opens straight to
// the client list. No login, no network, nothing leaves the phone.

import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';

import 'data/app_database.dart';
import 'screens/setup_screen.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  // A database that will not open is a startup failure, not a silent one:
  // show it, rather than a black screen the astrologer cannot explain.
  try {
    final profile = await AppDatabase.instance.loadProfile();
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
                  style: const TextStyle(fontSize: 12, color: Colors.black54),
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
      theme: ThemeData(
        colorScheme: ColorScheme.fromSeed(seedColor: const Color(0xFF8A6D3B)),
        useMaterial3: true,
      ),
      initialRoute: hasProfile ? '/home' : '/setup',
      routes: {
        '/setup': (_) => const SetupScreen(),
        '/home': (_) => const _HomePlaceholder(),
      },
    );
  }
}

/// Temporary landing screen. The client list replaces this in
/// `feat/mobile-clients`.
class _HomePlaceholder extends StatelessWidget {
  const _HomePlaceholder();

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('NASVEN ज्योतिष')),
      body: Center(
        child: Padding(
          padding: const EdgeInsets.all(32),
          child: Column(
            mainAxisAlignment: MainAxisAlignment.center,
            children: const [
              Icon(
                Icons.check_circle_outline,
                size: 48,
                color: Color(0xFF8A6D3B),
              ),
              SizedBox(height: 16),
              Text(
                'विवरण सुरक्षित हो गया',
                style: TextStyle(fontSize: 18, fontWeight: FontWeight.w600),
              ),
              SizedBox(height: 8),
              Text(
                'क्लाइंट सूची अगले चरण में जुड़ेगी।',
                textAlign: TextAlign.center,
                style: TextStyle(color: Colors.black54),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
