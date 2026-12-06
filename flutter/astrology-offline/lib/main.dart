// NASVEN Jyotish — Offline

import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';

import 'data/app_database.dart';
import 'data/city.dart';
import 'data/chart_repository.dart';
import 'notifications/reminder_sync.dart';
import 'screens/home_shell_screen.dart';
import 'screens/setup_screen.dart';
import 'theme/app_theme.dart';
import 'theme/theme_controller.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  try {
    final AstrologerProfile? profile = await AppDatabase.instance.loadProfile();
    await ChartRepository().markStaleForEngineChange();
    unawaited(ReminderSync().run());
    await ThemeController.instance.load();
    runApp(JyotishApp(hasProfile: profile != null));
    // Warm the city index after the first frame so the first search in the
    // client form is instant instead of parsing 36k rows on demand.
    WidgetsBinding.instance.addPostFrameCallback((_) {
      unawaited(CityRepository.instance.load());
    });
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
      theme: AppTheme.lightTheme,
      darkTheme: AppTheme.darkTheme,
      home: Scaffold(
        body: Center(
          child: Padding(
            padding: const EdgeInsets.all(32),
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              children: <Widget>[
                const Icon(Icons.error_outline, size: 48),
                const SizedBox(height: 16),
                const Text('डेटाबेस खुल नहीं पाया'),
                const SizedBox(height: 8),
                Text(
                  kDebugMode ? '$error' : 'कृपया ऐप को बंद कर दोबारा खोलें।',
                  textAlign: TextAlign.center,
                  style: const TextStyle(fontSize: 12),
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
    return ValueListenableBuilder<ThemeMode>(
      valueListenable: ThemeController.instance,
      builder: (context, mode, _) {
        return MaterialApp(
            title: 'NASVEN Jyotish',
            debugShowCheckedModeBanner: false,
            theme: AppTheme.lightTheme,
            darkTheme: AppTheme.darkTheme,
            themeMode: mode,
            // Two fixes that apply to every screen at once:
            //  - a tablet shows a centred column instead of a 1200 px wide form
            //  - a very large system font is clamped, so rows cannot overflow
            builder: (context, child) {
              final MediaQueryData media = MediaQuery.of(context);
              final Widget scaled = MediaQuery.withClampedTextScaling(
                maxScaleFactor: 1.3,
                child: child ?? const SizedBox.shrink(),
              );
              if (media.size.width <= 720) return scaled;
              return ColoredBox(
                color: Theme.of(context).colorScheme.surfaceContainerLowest,
                child: Center(
                  child: ConstrainedBox(
                    constraints: const BoxConstraints(maxWidth: 720),
                    child: scaled,
                  ),
                ),
              );
            },
            initialRoute: hasProfile ? '/home' : '/setup',
            routes: <String, WidgetBuilder>{
              '/setup': (_) => const SetupScreen(),
              '/home': (_) => const HomeShellScreen(),
            },
          );
        },
    );
  }
}
