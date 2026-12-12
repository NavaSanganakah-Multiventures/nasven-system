import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';

import '../api/astrology_api.dart';
import '../theme/app_theme.dart';
import '../utils/money.dart';

/// मेरे अपॉइंटमेंट: booked consultations with status and meeting link.
/// Completed sessions get an inline star-rating + comment review form.
class MyAppointmentsScreen extends StatefulWidget {
  const MyAppointmentsScreen({super.key});

  @override
  State<MyAppointmentsScreen> createState() => _MyAppointmentsScreenState();
}

class _MyAppointmentsScreenState extends State<MyAppointmentsScreen> {
  bool _busy = true;
  String? _error;
  List<dynamic> _appointments = [];

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      final list = await AstrologyApi.myConsultations();
      setState(() => _appointments = list);
    } catch (e) {
      setState(() => _error = e.toString());
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('मेरे अपॉइंटमेंट')),
      body: SafeArea(
        child: RefreshIndicator(
          onRefresh: _load,
          child: ListView(
            padding: const EdgeInsets.all(16),
            children: [
              if (_busy)
                const Padding(
                  padding: EdgeInsets.all(32),
                  child: Center(child: CircularProgressIndicator(strokeWidth: 2)),
                ),
              if (_error != null)
                Padding(
                  padding: const EdgeInsets.all(12),
                  child: Text(_error!, style: const TextStyle(color: AppColors.danger)),
                ),
              if (!_busy && _appointments.isEmpty && _error == null)
                const Padding(
                  padding: EdgeInsets.all(24),
                  child: Center(
                    child: Text('अभी कोई अपॉइंटमेंट बुक नहीं है। ज्योतिषी से परामर्श बुक करें।'),
                  ),
                ),
              for (final raw in _appointments)
                if (raw is Map<String, dynamic>)
                  Padding(
                    padding: const EdgeInsets.only(bottom: 12),
                    child: _AppointmentCard(
                      appointment: raw,
                      onChanged: _load,
                    ),
                  ),
            ],
          ),
        ),
      ),
    );
  }
}

class _AppointmentCard extends StatefulWidget {
  const _AppointmentCard({required this.appointment, required this.onChanged});

  final Map<String, dynamic> appointment;
  final VoidCallback onChanged;

  @override
  State<_AppointmentCard> createState() => _AppointmentCardState();
}

class _AppointmentCardState extends State<_AppointmentCard> {
  Map<String, dynamic> get appointment => widget.appointment;
  bool _reviewBoxOpen = false;
  bool _sending = false;
  int _rating = 0;
  String? _error;
  String? _done;
  final _comment = TextEditingController();

  Future<void> _submit() async {
    if (_rating < 1) return;
    setState(() {
      _sending = true;
      _error = null;
    });
    try {
      await AstrologyApi.submitReview(
        appointment['id'] as String,
        _rating,
        _comment.text.trim(),
      );
      setState(() {
        _sending = false;
        _done = 'समीक्षा सहेज ली गई — धन्यवाद! 🙏';
        _reviewBoxOpen = false;
      });
      widget.onChanged();
    } catch (e) {
      setState(() {
        _sending = false;
        _error = e.toString();
      });
    }
  }

  @override
  void dispose() {
    _comment.dispose();
    super.dispose();
  }

  Color get _statusColor {
    switch (appointment['status'] as String? ?? 'PENDING') {
      case 'CONFIRMED':
        return AppColors.success;
      case 'CANCELLED':
        return AppColors.danger;
      default:
        return AppColors.amberSoft;
    }
  }

  bool get _canReview =>
      (appointment['status'] as String? ?? '') == 'COMPLETED' &&
      (appointment['astrologer_id'] as String?)?.isNotEmpty == true;

  @override
  Widget build(BuildContext context) {
    final status = appointment['status'] as String? ?? 'PENDING';
    final meetingLink = appointment['meeting_link'] as String?;
    final fee = asNum(appointment['fee_paise']);

    return Card(
      child: Padding(
        padding: const EdgeInsets.all(14),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Expanded(
                  child: Text(
                    '${appointment['astrologer_name'] ?? appointment['service_title'] ?? 'परामर्श'}',
                    style: const TextStyle(fontWeight: FontWeight.w800, fontSize: 15),
                  ),
                ),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 3),
                  decoration: BoxDecoration(
                    color: _statusColor,
                    borderRadius: BorderRadius.circular(999),
                  ),
                  child: Text(status,
                      style: const TextStyle(
                          fontSize: 10, color: Colors.black, fontWeight: FontWeight.w800)),
                ),
              ],
            ),
            const SizedBox(height: 6),
            Text(
              '${appointment['preferred_date'] ?? '—'} • ${appointment['preferred_slot'] ?? '—'}'
              ' (${appointment['consultation_mode'] ?? '-'})',
              style: const TextStyle(fontSize: 12, color: AppColors.textSecondary),
            ),
            if (fee > 0)
              Text('शुल्क: ₹${formatRupeesFromPaise(fee)} (${appointment['payment_status'] ?? '-'})',
                  style: const TextStyle(
                      fontSize: 12, color: AppColors.textSecondary)),
            if (meetingLink?.isNotEmpty == true)
              Padding(
                padding: const EdgeInsets.only(top: 8),
                child: OutlinedButton.icon(
                  icon: const Icon(Icons.videocam, size: 16),
                  label: const Text('मीटिंग लिंक'),
                  onPressed: () async {
                    final uri = Uri.parse(meetingLink!);
                    if (await canLaunchUrl(uri)) {
                      await launchUrl(uri, mode: LaunchMode.externalApplication);
                    }
                  },
                ),
              ),
            if (_done != null)
              Padding(
                padding: const EdgeInsets.only(top: 8),
                child: Text(_done!,
                    style: const TextStyle(color: AppColors.success, fontSize: 12)),
              ),
            if (_canReview && _done == null) ...[
              if (!_reviewBoxOpen)
                Padding(
                  padding: const EdgeInsets.only(top: 8),
                  child: OutlinedButton.icon(
                    icon: const Icon(Icons.star, size: 16),
                    label: const Text('समीक्षा दें'),
                    onPressed: () => setState(() => _reviewBoxOpen = true),
                  ),
                )
              else
                Padding(
                  padding: const EdgeInsets.only(top: 10),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          for (var i = 1; i <= 5; i++)
                            IconButton(
                              icon: Icon(
                                i <= _rating ? Icons.star : Icons.star_border,
                                color: AppColors.amber,
                                size: 28,
                              ),
                              onPressed: () => setState(() => _rating = i),
                            ),
                        ],
                      ),
                      TextField(
                        controller: _comment,
                        decoration: const InputDecoration(
                          labelText: 'आपका अनुभव (वैकल्पिक)',
                          isDense: true,
                        ),
                        maxLines: 2,
                        maxLength: 1000,
                      ),
                      if (_error != null)
                        Padding(
                          padding: const EdgeInsets.only(top: 4),
                          child: Text(_error!,
                              style:
                                  const TextStyle(color: AppColors.danger, fontSize: 11)),
                        ),
                      const SizedBox(height: 8),
                      Row(
                        children: [
                          FilledButton(
                            onPressed: _rating < 1 || _sending ? null : _submit,
                            child: _sending
                                ? const SizedBox(height: 18, width: 18,
                                    child: CircularProgressIndicator(strokeWidth: 2))
                                : const Text('भेजें'),
                          ),
                          const SizedBox(width: 8),
                          TextButton(
                            onPressed: _sending
                                ? null
                                : () => setState(() => _reviewBoxOpen = false),
                            child: const Text('रद्द'),
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
            ],
          ],
        ),
      ),
    );
  }
}
