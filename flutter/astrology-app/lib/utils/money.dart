/// JSON numbers may arrive as int, double or — from PostgreSQL NUMERIC/BIGINT
/// columns — a string. Parse defensively so one odd field cannot crash a list.
num asNum(dynamic value) =>
    value is num ? value : num.tryParse('${value ?? ''}') ?? 0;

/// Formats a paise amount as rupees. Whole rupees show no decimals; amounts
/// with paise show exactly two, so the display never silently drops money.
String formatRupeesFromPaise(num? paise) {
  final amount = (paise ?? 0) / 100;
  return amount == amount.roundToDouble()
      ? amount.toStringAsFixed(0)
      : amount.toStringAsFixed(2);
}
