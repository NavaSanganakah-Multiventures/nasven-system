import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:url_launcher/url_launcher.dart';

import '../api/astrology_api.dart';
import '../theme/app_theme.dart';

/// Formats a paise amount as rupees. Whole rupees show no decimals; anything
/// with paise shows exactly two, so the displayed price never drifts from the
/// amount the server will charge (no silent rounding).
String _rupees(num? paise) {
  final value = (paise ?? 0) / 100;
  return value == value.roundToDouble()
      ? '₹${value.toStringAsFixed(0)}'
      : '₹${value.toStringAsFixed(2)}';
}

/// Astrologer profile: bio, services, reviews, live slot availability and
/// the booking flow (slot -> details -> confirmation with token).
class AstrologerDetailScreen extends StatefulWidget {
  const AstrologerDetailScreen({super.key, required this.astrologerId});

  final String astrologerId;

  @override
  State<AstrologerDetailScreen> createState() => _AstrologerDetailScreenState();
}

class _AstrologerDetailScreenState extends State<AstrologerDetailScreen> {
  bool _busy = true;
  String? _error;
  Map<String, dynamic>? _data;

  // Booking state
  Map<String, dynamic>? _service;
  DateTime _date = DateTime.now().add(const Duration(days: 1));
  List<dynamic> _slots = [];
  String? _selectedSlot;
  String _mode = 'call';
  final _name = TextEditingController();
  final _phone = TextEditingController();
  bool _booking = false;
  Map<String, dynamic>? _booked;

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
      final data = await AstrologyApi.fetchAstrologer(widget.astrologerId);
      setState(() {
        _data = data;
        final services = (data['services'] as List?) ?? [];
        if (services.isNotEmpty) _service = services.first as Map<String, dynamic>;
      });
      if (_service != null) await _loadSlots();
    } catch (e) {
      setState(() => _error = e.toString());
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  Future<void> _loadSlots() async {
    if (_service == null) return;
    String two(int n) => n.toString().padLeft(2, '0');
    final dateStr =
        '${_date.year}-${two(_date.month)}-${two(_date.day)}';
    try {
      final res = await AstrologyApi.fetchAstrologerAvailability(
        widget.astrologerId,
        dateStr,
      );
      setState(() {
        _slots = (res['slots'] as List?) ?? [];
        _selectedSlot = null;
      });
    } catch (_) {
      setState(() => _slots = []);
    }
  }

  Future<void> _book() async {
    if (_service == null || _selectedSlot == null) return;
    final name = _name.text.trim();
    final phone = _phone.text.trim();
    if (name.length < 2) {
      setState(() => _error = 'कृपया अपना पूरा नाम दर्ज करें।');
      return;
    }
    if (phone.length < 8) {
      setState(() => _error = 'कृपया सही फ़ोन / WhatsApp नंबर दर्ज करें।');
      return;
    }
    setState(() {
      _booking = true;
      _error = null;
    });
    try {
      String two(int n) => n.toString().padLeft(2, '0');
      final appt = await AstrologyApi.bookConsultation(
        astrologerId: widget.astrologerId,
        astrologerServiceId: _service!['id'] as String,
        clientName: name,
        phone: phone,
        topic: (_service!['title'] as String?) ?? 'परामर्श',
        consultationMode: _mode,
        preferredDate: '${_date.year}-${two(_date.month)}-${two(_date.day)}',
        preferredSlot: _selectedSlot!,
      );
      setState(() => _booked = appt['appointment'] as Map<String, dynamic>? ?? appt);
    } catch (e) {
      setState(() => _error = e.toString());
    } finally {
      if (mounted) setState(() => _booking = false);
    }
  }

  @override
  void dispose() {
    _name.dispose();
    _phone.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final astrologer = (_data?['astrologer'] as Map<String, dynamic>?) ?? const {};
    final services = (_data?['services'] as List?) ?? [];
    final reviews = (_data?['reviews'] as List?) ?? [];

    return Scaffold(
      appBar: AppBar(title: Text(astrologer['display_name'] as String? ?? 'ज्योतिषी')),
      body: SafeArea(
        child: ListView(
          padding: const EdgeInsets.all(16),
          children: [
            if (_busy)
              const Padding(
                padding: EdgeInsets.all(32),
                child: Center(child: CircularProgressIndicator(strokeWidth: 2)),
              ),
            if (_error != null && _data == null)
              Padding(
                padding: const EdgeInsets.all(12),
                child: Text(_error!, style: const TextStyle(color: AppColors.danger)),
              ),
            if (_data != null) ...[
              Card(
                child: Padding(
                  padding: const EdgeInsets.all(16),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          Expanded(
                            child: Text(
                              '${astrologer['experience_years'] ?? 0} वर्ष अनुभव • '
                              '${((astrologer['languages'] as List?) ?? []).join(', ')}',
                              style: const TextStyle(
                                  fontSize: 12, color: AppColors.textSecondary),
                            ),
                          ),
                          if (astrologer['avg_rating'] != null)
                            Row(
                              children: [
                                const Icon(Icons.star,
                                    color: AppColors.amber, size: 15),
                                Text(((astrologer['avg_rating'] as num)).toStringAsFixed(1),
                                    style: const TextStyle(
                                        fontWeight: FontWeight.w800)),
                              ],
                            ),
                        ],
                      ),
                      if ((astrologer['bio'] as String?)?.isNotEmpty == true)
                        Padding(
                          padding: const EdgeInsets.only(top: 8),
                          child: Text(astrologer['bio'] as String,
                              style:
                                  const TextStyle(fontSize: 13, height: 1.4)),
                        ),
                    ],
                  ),
                ),
              ),
              const SizedBox(height: 14),

              // Service chooser
              if (services.isNotEmpty) ...[
                const Text('सेवा चुनें',
                    style: TextStyle(fontWeight: FontWeight.w800)),
                const SizedBox(height: 8),
                for (final raw in services)
                  if (raw is Map<String, dynamic>)
                    _serviceTile(raw),
                const SizedBox(height: 14),
              ],

              // Date + slot
              Row(
                children: [
                  Expanded(
                    child: OutlinedButton.icon(
                      icon: const Icon(Icons.calendar_today, size: 16),
                      label: Text('${_date.day}/${_date.month}/${_date.year}'),
                      onPressed: () async {
                        final picked = await showDatePicker(
                          context: context,
                          initialDate: _date,
                          firstDate: DateTime.now(),
                          lastDate: DateTime.now().add(const Duration(days: 60)),
                        );
                        if (picked != null) {
                          setState(() => _date = picked);
                          await _loadSlots();
                        }
                      },
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 10),
              Wrap(
                spacing: 8,
                runSpacing: 8,
                children: [
                  for (final raw in _slots)
                    if (raw is Map<String, dynamic>)
                      _slotChip(raw),
                ],
              ),
              const SizedBox(height: 14),

              // Mode
              const Text('माध्यम', style: TextStyle(fontWeight: FontWeight.w800)),
              const SizedBox(height: 8),
              SegmentedButton<String>(
                segments: const [
                  ButtonSegment(value: 'call', label: Text('फ़ोन')),
                  ButtonSegment(value: 'video', label: Text('वीडियो')),
                  ButtonSegment(value: 'in_person', label: Text('प्रत्यक्ष')),
                ],
                selected: {_mode},
                onSelectionChanged: (sel) => setState(() => _mode = sel.first),
              ),
              const SizedBox(height: 16),

              // Contact
              TextFormField(
                controller: _name,
                decoration: const InputDecoration(labelText: 'आपका नाम'),
              ),
              const SizedBox(height: 10),
              TextFormField(
                controller: _phone,
                keyboardType: TextInputType.phone,
                decoration: const InputDecoration(labelText: 'फ़ोन / WhatsApp'),
              ),
              const SizedBox(height: 16),
              if (_error != null)
                Padding(
                  padding: const EdgeInsets.only(bottom: 10),
                  child: Text(_error!,
                      style: const TextStyle(color: AppColors.danger)),
                ),
              FilledButton(
                onPressed: (_booking || _selectedSlot == null) ? null : _book,
                child: _booking
                    ? const SizedBox(
                        height: 20, width: 20,
                        child: CircularProgressIndicator(strokeWidth: 2))
                    : Text(
                        'बुक करें${_service != null ? ' (${_rupees(_service!['fee_paise'] as num?)})' : ''}'),
              ),
              if (_booked != null) _BookedCard(appointment: _booked!),

              // Reviews
              if (reviews.isNotEmpty) ...[
                const SizedBox(height: 20),
                const Text('यजमानों के अनुभव',
                    style: TextStyle(fontWeight: FontWeight.w800)),
                const SizedBox(height: 8),
                for (final raw in reviews)
                  if (raw is Map<String, dynamic>)
                    _reviewTile(raw),
              ],
            ],
          ],
        ),
      ),
    );
  }

  Widget _serviceTile(Map<String, dynamic> svc) {
    final selected = _service?['id'] == svc['id'];
    return Padding(
      padding: const EdgeInsets.only(bottom: 8),
      child: Card(
        color: selected ? AppColors.amber : null,
        child: InkWell(
          borderRadius: BorderRadius.circular(16),
          onTap: () async {
            setState(() => _service = svc);
            await _loadSlots();
          },
          child: Padding(
            padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
            child: Row(
              children: [
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(svc['title'] as String? ?? '',
                          style: TextStyle(
                              fontWeight: FontWeight.w700,
                              fontSize: 13,
                              color: selected ? Colors.black : null)),
                      Text('${svc['duration_minutes'] ?? 30} मिनट',
                          style: TextStyle(
                              fontSize: 11,
                              color: selected ? Colors.black54 : AppColors.textSecondary)),
                    ],
                  ),
                ),
                Text(_rupees(svc['fee_paise'] as num?),
                    style: TextStyle(
                        fontWeight: FontWeight.w800,
                        fontSize: 15,
                        color: selected ? Colors.black : AppColors.amberSoft)),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Widget _slotChip(Map<String, dynamic> slot) {
    final label = slot['slot'] as String? ?? '';
    final available = slot['available'] == true;
    final selected = _selectedSlot == label;
    return ChoiceChip(
      label: Text(label),
      selected: selected,
      onSelected: available
          ? (_) => setState(() => _selectedSlot = selected ? null : label)
          : null,
    );
  }

  Widget _reviewTile(Map<String, dynamic> review) {
    final rating = (review['rating'] as num?) ?? 0;
    return Padding(
      padding: const EdgeInsets.only(bottom: 8),
      child: Card(
        child: ListTile(
          dense: true,
          title: Row(
            children: [
              for (var i = 0; i < rating; i++)
                const Icon(Icons.star, color: AppColors.amber, size: 13),
            ],
          ),
          subtitle: (review['comment'] as String?)?.isNotEmpty == true
              ? Text(review['comment'] as String,
                  style: const TextStyle(
                      fontSize: 12, color: AppColors.textSecondary))
              : null,
        ),
      ),
    );
  }
}

class _BookedCard extends StatelessWidget {
  const _BookedCard({required this.appointment});

  final Map<String, dynamic> appointment;

  Future<void> _openPayment(BuildContext context, String token) async {
    final uri = Uri.parse(
      'https://astrology.nasven.com/pay/${Uri.encodeComponent(token)}',
    );
    var launched = false;
    try {
      launched = await launchUrl(uri, mode: LaunchMode.externalApplication);
    } on PlatformException {
      launched = false;
    }
    if (!launched && context.mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('भुगतान लिंक ब्राउज़र में नहीं खुल सका।')),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    final token = appointment['token'] as String? ?? '';
    final feePaise = (appointment['fee_paise'] as num?) ?? 0;
    final paid = appointment['payment_status'] == 'PAID';

    return Padding(
      padding: const EdgeInsets.only(top: 14),
      child: Card(
        color: AppColors.success,
        child: Padding(
          padding: const EdgeInsets.all(14),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text('अपॉइंटमेंट दर्ज हो गया 🙏',
                  style: TextStyle(
                      fontWeight: FontWeight.w900, color: Colors.black, fontSize: 15)),
              const SizedBox(height: 4),
              Text('टोकन: $token',
                  style: const TextStyle(fontSize: 12, color: Colors.black87)),
              if (token.isNotEmpty && feePaise > 0 && !paid) ...[
                const SizedBox(height: 10),
                FilledButton.icon(
                  style: FilledButton.styleFrom(
                    backgroundColor: Colors.black,
                    foregroundColor: Colors.white,
                  ),
                  icon: const Icon(Icons.payment, size: 16),
                  label: Text('ऑनलाइन भुगतान करें (${_rupees(feePaise)})'),
                  onPressed: () => _openPayment(context, token),
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }
}
