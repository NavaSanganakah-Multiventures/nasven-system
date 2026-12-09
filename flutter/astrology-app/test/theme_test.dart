import 'package:flutter_test/flutter_test.dart';
import 'package:nasven_astrology/theme/app_theme.dart';

void main() {
  test('brand theme exposes the NASVEN palette', () {
    final theme = buildNasvenTheme();
    expect(theme.colorScheme.primary.toARGB32(), 0xFFf59e0b); // amber
    expect(theme.scaffoldBackgroundColor.toARGB32(), 0xFF060913);
  });
}
