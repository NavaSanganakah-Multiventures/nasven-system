// Pure Dart, no Flutter imports. Kept separate so it can be tested with plain
// `dart test` and reused by any future importer.

/// Splits a SQL script into statements.
///
/// Comment lines are removed **before** splitting. Splitting first and then
/// discarding chunks that start with `--` drops any statement preceded by a
/// comment — which silently cost two tables in review before this was a
/// separate, tested function.
///
/// The schema contains no triggers or functions, so splitting on `;` is safe.
/// If that ever changes, this must move to a real statement splitter.
List<String> splitSqlStatements(String script) {
  final withoutComments = script
      .split('\n')
      .where((line) => !line.trimLeft().startsWith('--'))
      .join('\n');
  return withoutComments
      .split(';')
      .map((s) => s.trim())
      .where((s) => s.isNotEmpty)
      .toList();
}
