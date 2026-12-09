import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';

import '../api/astrology_api.dart';
import '../theme/app_theme.dart';

/// मेरे अपॉइंटमेंट: booked consultations with status and meeting link.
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
                    child: _AppointmentCard(appointment: raw),
                  ),
            ],
          ),
        ),
      ),
    );
  }
}

class _AppointmentCard extends StatelessWidget {
  const _AppointmentCard({required this.appointment});

  final Map<String, dynamic> appointment;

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

  @override
  Widget build(BuildContext context) {
    final status = appointment['status'] as String? ?? 'PENDING';
    final meetingLink = appointment['meeting_link'] as String?;
    final fee = (appointment['fee_paise'] as num?) ?? 0;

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
                    appointment['astrologer_name'] as String? ??
                        appointment['service_title'] as String? ??
                        'परामर्श',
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
              Text('शुल्क: ₹${(fee / 100).truncate()} (${appointment['payment_status'] ?? '-'})',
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
          ],
        ),
      ),
    );
  }
}
