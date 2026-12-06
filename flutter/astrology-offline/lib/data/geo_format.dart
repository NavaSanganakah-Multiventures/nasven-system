// Human-readable coordinates and UTC offsets.
//
// A southern latitude is not "23.17° N" and a western longitude is not
// "75.79° E". The sign has to reach the label, and the timezone has to show
// minutes (UTC +05:30), not a raw 5.5.

String formatLatitude(double value) =>
    '${value.abs().toStringAsFixed(4)}° ${value < 0 ? 'S' : 'N'}';

String formatLongitude(double value) =>
    '${value.abs().toStringAsFixed(4)}° ${value < 0 ? 'W' : 'E'}';

String formatUtcOffset(double hours) {
  final bool negative = hours < 0;
  final double absolute = hours.abs();
  int wholeHours = absolute.floor();
  int minutes = ((absolute - wholeHours) * 60).round();
  if (minutes == 60) {
    wholeHours += 1;
    minutes = 0;
  }
  final String hh = wholeHours.toString().padLeft(2, '0');
  final String mm = minutes.toString().padLeft(2, '0');
  return 'UTC ${negative ? '-' : '+'}$hh:$mm';
}
