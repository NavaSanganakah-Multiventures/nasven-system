import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';

import '../api/astrology_api.dart';
import '../theme/app_theme.dart';
import '../utils/money.dart';

/// मेरे अपॉइंटमेंट: booked consultations with tinted Hindi status badges,
/// meeting links, and inline review submission for completed sessions.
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
      if (!mounted) return;
      setState(() => _appointments = list);
    } catch (e) {
      if (mounted) setState(() => _error = e.toString());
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
            padding: const EdgeInsets.fromLTRB(16, 8, 16, 24),
            children: [
              if (_busy)
                const Padding(
                  padding: EdgeInsets.all(36),
                  child: Center(child: CircularProgressIndicator(strokeWidth: 2)),
                ),
              if (_error != null)
                Container(
                  padding: const EdgeInsets.all(14),
                  decoration: BoxDecoration(
                    color: AppColors.dangerTint,
                    borderRadius: BorderRadius.circular(14),
                    border: Border.all(color: AppColors.danger.withValues(alpha: 0.45)),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(_error!, style: const TextStyle(color: AppColors.danger, fontSize: 12.5)),
                      const SizedBox(height: 8),
                      TextButton.icon(
                        icon: const Icon(Icons.refresh, size: 16),
                        label: const Text('पुनः प्रयास करें'),
                        onPressed: _load,
                      ),
                    ],
                  ),
                ),
              if (!_busy && _appointments.isEmpty && _error == null)
                const Card(
                  child: Padding(
                    padding: EdgeInsets.all(28),
                    child: Column(
                      children: [
                        Icon(Icons.event_note_outlined, size: 40, color: AppColors.textMuted),
                        SizedBox(height: 10),
                        Text(
                          'अभी कोई अपॉइंटमेंट बुक नहीं है। ज्योतिषी से परामर्श बुक करें।',
                          textAlign: TextAlign.center,
                          style: TextStyle(color: AppColors.textSecondary),
                        ),
                      ],
                    ),
                  ),
                ),
              for (final raw in _appointments)
                if (raw is Map<String, dynamic>)
                  Padding(
                    padding: const EdgeInsets.only(bottom: 12),
                    child: _AppointmentCard(appointment: raw, onChanged: _load),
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
      if (!mounted) return;
      setState(() {
        _sending = false;
        _done = 'समीक्षा सहेज ली गई — धन्यवाद!';
        _reviewBoxOpen = false;
      });
      widget.onChanged();
    } catch (e) {
      if (!mounted) return;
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

  (Color, String) get _statusMeta {
    switch (appointment['status'] as String? ?? 'PENDING') {
      case 'CONFIRMED':
        return (AppColors.success, 'पुष्ट');
      case 'COMPLETED':
        return (AppColors.info, 'पूर्ण');
      case 'CANCELLED':
        return (AppColors.danger, 'रद्द');
      default:
        return (AppColors.amberSoft, 'प्रतीक्षारत');
    }
  }

  bool get _canReview =>
      (appointment['status'] as String? ?? '') == 'COMPLETED' &&
      (appointment['astrologer_id'] as String?)?.isNotEmpty == true;

  @override
  Widget build(BuildContext context) {
    final (statusColor, statusLabel) = _statusMeta;
    final meetingLink = appointment['meeting_link'] as String?;
    final fee = asNum(appointment['fee_paise']);
    final mode = (appointment['consultation_mode'] ?? '-').toString();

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
                  padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 4),
                  decoration: BoxDecoration(
                    color: statusColor.withValues(alpha: 0.16),
                    borderRadius: BorderRadius.circular(999),
                    border: Border.all(color: statusColor.withValues(alpha: 0.5)),
                  ),
                  child: Text(
                    statusLabel,
                    style: TextStyle(
                      fontSize: 10.5,
                      color: statusColor,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 10),
            Wrap(
              spacing: 8,
              runSpacing: 6,
              crossAxisAlignment: WrapCrossAlignment.center,
              children: [
                Row(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    const Icon(Icons.calendar_today_outlined, size: 14, color: AppColors.textMuted),
                    const SizedBox(width: 6),
                    Flexible(
                      child: Text(
                        '${appointment['preferred_date'] ?? '—'} • ${appointment['preferred_slot'] ?? '—'}',
                        style: const TextStyle(fontSize: 12.5, color: AppColors.textSecondary),
                      ),
                    ),
                  ],
                ),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 2),
                  decoration: BoxDecoration(
                    color: AppColors.surfaceRaised,
                    borderRadius: BorderRadius.circular(6),
                  ),
                  child: Text(
                    mode,
                    style: const TextStyle(fontSize: 10.5, color: AppColors.textSecondary),
                  ),
                ),
              ],
            ),
            if (fee > 0) ...[
              const SizedBox(height: 6),
              Row(
                children: [
                  const Icon(Icons.payments_outlined, size: 14, color: AppColors.textMuted),
                  const SizedBox(width: 6),
                  Text(
                    'शुल्क: ₹${formatRupeesFromPaise(fee)} (${appointment['payment_status'] ?? '-'})',
                    style: const TextStyle(fontSize: 12.5, color: AppColors.textSecondary),
                  ),
                ],
              ),
            ],
            if (meetingLink?.isNotEmpty == true)
              Padding(
                padding: const EdgeInsets.only(top: 12),
                child: FilledButton.icon(
                  style: FilledButton.styleFrom(minimumSize: const Size.fromHeight(44)),
                  icon: const Icon(Icons.videocam_outlined, size: 18),
                  label: const Text('मीटिंग में जुड़ें'),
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
                padding: const EdgeInsets.only(top: 10),
                child: Row(
                  children: [
                    const Icon(Icons.check_circle_outline, size: 16, color: AppColors.success),
                    const SizedBox(width: 6),
                    Text(_done!, style: const TextStyle(color: AppColors.success, fontSize: 12.5)),
                  ],
                ),
              ),
            if (_canReview && _done == null) ...[
              if (!_reviewBoxOpen)
                Padding(
                  padding: const EdgeInsets.only(top: 10),
                  child: OutlinedButton.icon(
                    style: OutlinedButton.styleFrom(minimumSize: const Size.fromHeight(44)),
                    icon: const Icon(Icons.star_outline_rounded, size: 17),
                    label: const Text('समीक्षा दें'),
                    onPressed: () => setState(() => _reviewBoxOpen = true),
                  ),
                )
              else
                Padding(
                  padding: const EdgeInsets.only(top: 12),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          for (var i = 1; i <= 5; i++)
                            IconButton(
                              tooltip: '$i स्टार',
                              icon: Icon(
                                i <= _rating ? Icons.star_rounded : Icons.star_outline_rounded,
                                color: AppColors.amber,
                                size: 30,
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
                              style: const TextStyle(color: AppColors.danger, fontSize: 11.5)),
                        ),
                      const SizedBox(height: 8),
                      Row(
                        children: [
                          FilledButton(
                            style: FilledButton.styleFrom(minimumSize: const Size(116, 44)),
                            onPressed: _rating < 1 || _sending ? null : _submit,
                            child: _sending
                                ? const SizedBox(
                                    height: 18,
                                    width: 18,
                                    child: CircularProgressIndicator(strokeWidth: 2, color: Colors.black),
                                  )
                                : const Text('भेजें'),
                          ),
                          const SizedBox(width: 8),
                          TextButton(
                            onPressed: _sending
                                ? null
                                : () => setState(() => _reviewBoxOpen = false),
                            child: const Text('रद्द करें'),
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
