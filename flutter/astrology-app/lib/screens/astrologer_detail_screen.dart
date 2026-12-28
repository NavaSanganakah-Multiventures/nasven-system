import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:url_launcher/url_launcher.dart';

import '../api/astrology_api.dart';
import '../theme/app_theme.dart';
import '../utils/money.dart';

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
  bool _slotsLoading = false;
  bool _slotsFailed = false;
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
    setState(() {
      _slotsLoading = true;
      _slotsFailed = false;
    });
    String two(int n) => n.toString().padLeft(2, '0');
    final dateStr =
        '${_date.year}-${two(_date.month)}-${two(_date.day)}';
    try {
      final res = await AstrologyApi.fetchAstrologerAvailability(
        widget.astrologerId,
        dateStr,
      );
      if (!mounted) return;
      setState(() {
        _slots = (res['slots'] as List?) ?? [];
        _selectedSlot = null;
      });
    } catch (_) {
      if (mounted) {
        setState(() {
          _slots = [];
          _slotsFailed = true;
        });
      }
    } finally {
      if (mounted) setState(() => _slotsLoading = false);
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
              Container(
                margin: const EdgeInsets.only(bottom: 12),
                padding: const EdgeInsets.all(14),
                decoration: BoxDecoration(
                  color: AppColors.dangerTint,
                  borderRadius: BorderRadius.circular(14),
                  border: Border.all(color: AppColors.danger.withValues(alpha: 0.45)),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(_error!,
                        style: const TextStyle(color: AppColors.danger, fontSize: 12.5)),
                    const SizedBox(height: 8),
                    TextButton.icon(
                      icon: const Icon(Icons.refresh, size: 16),
                      label: const Text('पुनः प्रयास करें'),
                      onPressed: _busy ? null : _load,
                    ),
                  ],
                ),
              ),
            if (_data != null) ...[
              Container(
                padding: const EdgeInsets.all(16),
                decoration: BoxDecoration(
                  gradient: const LinearGradient(
                    colors: [Color(0xFF131D33), Color(0xFF0B1120)],
                    begin: Alignment.topLeft,
                    end: Alignment.bottomRight,
                  ),
                  borderRadius: BorderRadius.circular(20),
                  border: Border.all(color: AppColors.amber.withValues(alpha: 0.35)),
                ),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Container(
                          width: 54,
                          height: 54,
                          decoration: BoxDecoration(
                            color: AppColors.amberTint,
                            shape: BoxShape.circle,
                            border: Border.all(
                              color: AppColors.amber.withValues(alpha: 0.55),
                              width: 1.5,
                            ),
                          ),
                          child: Center(
                            child: Text(
                              ((astrologer['display_name'] as String?) ?? 'ज').isEmpty
                                  ? 'ज'
                                  : (astrologer['display_name'] as String? ?? 'ज')
                                      .substring(0, 1),
                              style: const TextStyle(
                                fontSize: 22,
                                fontWeight: FontWeight.w900,
                                color: AppColors.amber,
                              ),
                            ),
                          ),
                        ),
                        const SizedBox(width: 12),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                astrologer['display_name'] as String? ?? 'ज्योतिषी',
                                style: const TextStyle(
                                    fontSize: 18, fontWeight: FontWeight.w800),
                              ),
                              const SizedBox(height: 4),
                              Text(
                                '${astrologer['experience_years'] ?? 0} वर्ष अनुभव • '
                                '${((astrologer['languages'] as List?) ?? []).join(', ')}',
                                style: const TextStyle(
                                    fontSize: 12, color: AppColors.textSecondary),
                              ),
                              if (astrologer['kyc_status'] == 'VERIFIED') ...[
                                const SizedBox(height: 6),
                                Container(
                                  padding: const EdgeInsets.symmetric(
                                      horizontal: 8, vertical: 3),
                                  decoration: BoxDecoration(
                                    color: AppColors.success.withValues(alpha: 0.16),
                                    borderRadius: BorderRadius.circular(999),
                                    border: Border.all(
                                        color: AppColors.success.withValues(alpha: 0.55)),
                                  ),
                                  child: const Row(
                                    mainAxisSize: MainAxisSize.min,
                                    children: [
                                      Icon(Icons.verified_outlined,
                                          size: 12, color: AppColors.success),
                                      SizedBox(width: 4),
                                      Text(
                                        'सत्यापित ज्योतिषी',
                                        style: TextStyle(
                                          fontSize: 11,
                                          fontWeight: FontWeight.w700,
                                          color: AppColors.success,
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                              ],
                            ],
                          ),
                        ),
                        if (astrologer['avg_rating'] != null)
                          Container(
                            padding: const EdgeInsets.symmetric(
                                horizontal: 10, vertical: 5),
                            decoration: BoxDecoration(
                              color: AppColors.amberTint,
                              borderRadius: BorderRadius.circular(999),
                            ),
                            child: Row(
                              mainAxisSize: MainAxisSize.min,
                              children: [
                                const Icon(Icons.star,
                                    color: AppColors.amber, size: 14),
                                const SizedBox(width: 4),
                                Text(
                                  ((astrologer['avg_rating'] as num)).toStringAsFixed(1),
                                  style: const TextStyle(fontWeight: FontWeight.w800),
                                ),
                                if (astrologer['review_count'] != null)
                                  Text(
                                    ' (${astrologer['review_count']})',
                                    style: const TextStyle(
                                        fontSize: 11,
                                        color: AppColors.textSecondary),
                                  ),
                              ],
                            ),
                          ),
                      ],
                    ),
                    if (((astrologer['specialties'] as List?) ?? []).isNotEmpty) ...[
                      const SizedBox(height: 10),
                      Wrap(
                        spacing: 6,
                        runSpacing: 6,
                        children: [
                          for (final s in (astrologer['specialties'] as List))
                            Container(
                              padding: const EdgeInsets.symmetric(
                                  horizontal: 10, vertical: 4),
                              decoration: BoxDecoration(
                                color: AppColors.surfaceRaised,
                                borderRadius: BorderRadius.circular(999),
                                border: Border.all(color: AppColors.border),
                              ),
                              child: Text(
                                '$s',
                                style: const TextStyle(
                                    fontSize: 11, color: AppColors.textSecondary),
                              ),
                            ),
                        ],
                      ),
                    ],
                    if ((astrologer['bio'] as String?)?.isNotEmpty == true)
                      Padding(
                        padding: const EdgeInsets.only(top: 10),
                        child: Text(astrologer['bio'] as String,
                            style: const TextStyle(fontSize: 13, height: 1.4)),
                      ),
                  ],
                ),
              ),
              const SizedBox(height: 14),

              // Service chooser
              if (services.isNotEmpty) ...[
                const Text('सेवा चुनें',
                    style: TextStyle(fontWeight: FontWeight.w800, fontSize: 16)),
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
              if (!_slotsLoading && !_slotsFailed && _service != null && _slots.isEmpty)
                const Padding(
                  padding: EdgeInsets.only(top: 4),
                  child: Text(
                    'इस तिथि पर उपलब्ध स्लॉट नहीं दिख रहे — दूसरी तिथि चुनकर देखें।',
                    style: TextStyle(fontSize: 12, color: AppColors.textSecondary),
                  ),
                ),
              if (_slotsFailed && !_slotsLoading)
                Container(
                  margin: const EdgeInsets.only(top: 4),
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    color: AppColors.dangerTint,
                    borderRadius: BorderRadius.circular(12),
                    border: Border.all(color: AppColors.danger.withValues(alpha: 0.45)),
                  ),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Text(
                        'स्लॉट लोड नहीं हुए। नेटवर्क जाँचकर पुनः प्रयास करें।',
                        style: TextStyle(color: AppColors.danger, fontSize: 12.5),
                      ),
                      const SizedBox(height: 8),
                      TextButton.icon(
                        icon: const Icon(Icons.refresh, size: 16),
                        label: const Text('पुनः प्रयास करें'),
                        onPressed: _loadSlots,
                      ),
                    ],
                  ),
                ),
              const SizedBox(height: 14),

              // Mode
              const Text('माध्यम', style: TextStyle(fontWeight: FontWeight.w800, fontSize: 16)),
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
                decoration: const InputDecoration(
                  labelText: 'आपका नाम',
                  prefixIcon: Icon(Icons.person_outline, color: AppColors.textMuted),
                ),
              ),
              const SizedBox(height: 10),
              TextFormField(
                controller: _phone,
                keyboardType: TextInputType.phone,
                decoration: const InputDecoration(
                  labelText: 'फ़ोन / WhatsApp',
                  prefixIcon: Icon(Icons.phone_outlined, color: AppColors.textMuted),
                ),
              ),
              const SizedBox(height: 16),
              if (_error != null)
                Container(
                  margin: const EdgeInsets.only(bottom: 12),
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    color: AppColors.dangerTint,
                    borderRadius: BorderRadius.circular(12),
                    border: Border.all(color: AppColors.danger.withValues(alpha: 0.45)),
                  ),
                  child: Row(
                    children: [
                      const Icon(Icons.error_outline, color: AppColors.danger, size: 18),
                      const SizedBox(width: 8),
                      Expanded(
                        child: Text(
                          _error!,
                          style: const TextStyle(color: AppColors.danger, fontSize: 12.5),
                        ),
                      ),
                    ],
                  ),
                ),
              FilledButton(
                onPressed: (_booking || _selectedSlot == null) ? null : _book,
                child: _booking
                    ? const SizedBox(
                        height: 20, width: 20,
                        child: CircularProgressIndicator(strokeWidth: 2))
                    : Text(
                        'बुक करें${_service != null ? ' (₹${formatRupeesFromPaise(_service!['fee_paise'] as num?)})' : ''}'),
              ),
              if (_booked != null) _BookedCard(appointment: _booked!),

              // Reviews
              if (reviews.isNotEmpty) ...[
                const SizedBox(height: 20),
                const Text('यजमानों के अनुभव',
                    style: TextStyle(fontWeight: FontWeight.w800, fontSize: 16)),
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
                Text('₹${formatRupeesFromPaise(svc['fee_paise'] as num?)}',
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
              if (token.isNotEmpty) ...[
                const SizedBox(height: 8),
                TextButton.icon(
                  style: TextButton.styleFrom(foregroundColor: Colors.black),
                  icon: const Icon(Icons.content_copy_outlined, size: 16),
                  label: const Text('टोकन कॉपी करें'),
                  onPressed: () async {
                    await Clipboard.setData(ClipboardData(text: token));
                    if (context.mounted) {
                      ScaffoldMessenger.of(context).showSnackBar(
                        const SnackBar(content: Text('टोकन कॉपी हो गया।')),
                      );
                    }
                  },
                ),
              ],
              if (token.isNotEmpty && feePaise > 0 && !paid) ...[
                const SizedBox(height: 10),
                FilledButton.icon(
                  style: FilledButton.styleFrom(
                    backgroundColor: Colors.black,
                    foregroundColor: Colors.white,
                  ),
                  icon: const Icon(Icons.payment, size: 16),
                  label: Text('ऑनलाइन भुगतान करें (₹${formatRupeesFromPaise(feePaise)})'),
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
