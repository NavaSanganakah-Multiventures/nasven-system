// Form screen to add a consultation in NASVEN Jyotish.

import 'package:flutter/material.dart';
import '../data/consultation.dart';
import '../data/consultation_client_repository.dart';

class ConsultationFormScreen extends StatefulWidget {
  const ConsultationFormScreen({
    super.key,
    required this.clientId,
    required this.clientName,
  });

  final int clientId;
  final String clientName;

  @override
  State<ConsultationFormScreen> createState() => _ConsultationFormScreenState();
}

class _ConsultationFormScreenState extends State<ConsultationFormScreen> {
  final _formKey = GlobalKey<FormState>();
  final _repository = ConsultationClientRepository();

  late final TextEditingController _subjectController;
  late final TextEditingController _notesController;
  late final TextEditingController _feeController;

  DateTime _heldOn = DateTime.now();
  DateTime? _followUpOn;
  String _mode = 'call';
  String _status = 'done';
  bool _saving = false;

  @override
  void initState() {
    super.initState();
    _subjectController = TextEditingController();
    _notesController = TextEditingController();
    _feeController = TextEditingController(text: '500');
  }

  @override
  void dispose() {
    _subjectController.dispose();
    _notesController.dispose();
    _feeController.dispose();
    super.dispose();
  }

  Future<void> _pickHeldOnDate() async {
    final picked = await showDatePicker(
      context: context,
      initialDate: _heldOn,
      firstDate: DateTime(2000),
      lastDate: DateTime.now().add(const Duration(days: 365)),
    );
    if (picked != null) setState(() => _heldOn = picked);
  }

  Future<void> _pickFollowUpDate() async {
    final picked = await showDatePicker(
      context: context,
      initialDate: _followUpOn ?? DateTime.now().add(const Duration(days: 15)),
      firstDate: DateTime.now(),
      lastDate: DateTime.now().add(const Duration(days: 730)),
    );
    if (picked != null) setState(() => _followUpOn = picked);
  }

  Future<void> _save() async {
    if (!_formKey.currentState!.validate()) return;
    setState(() => _saving = true);

    try {
      final heldOnStr = '${_heldOn.year.toString().padLeft(4, '0')}-'
          '${_heldOn.month.toString().padLeft(2, '0')}-'
          '${_heldOn.day.toString().padLeft(2, '0')}';

      String? followUpStr;
      if (_followUpOn != null) {
        followUpStr = '${_followUpOn!.year.toString().padLeft(4, '0')}-'
            '${_followUpOn!.month.toString().padLeft(2, '0')}-'
            '${_followUpOn!.day.toString().padLeft(2, '0')}';
      }

      final feeRupees = double.tryParse(_feeController.text.trim()) ?? 0.0;
      final feePaise = (feeRupees * 100).round().clamp(0, 2147483647).toInt();

      final c = Consultation(
        clientId: widget.clientId,
        heldOn: heldOnStr,
        mode: _mode,
        subject: _subjectController.text.trim().isEmpty ? null : _subjectController.text.trim(),
        notes: _notesController.text.trim().isEmpty ? null : _notesController.text.trim(),
        feePaise: feePaise,
        followUpOn: followUpStr,
        status: _status,
        createdAt: '',
      );

      await _repository.insertConsultation(c);
      if (mounted) Navigator.of(context).pop(true);
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('परामर्श सहेजा नहीं गया: $e')),
        );
      }
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: Text('${widget.clientName} — परामर्श प्रविष्टि'),
        actions: [
          IconButton(
            icon: const Icon(Icons.check),
            onPressed: _saving ? null : _save,
          ),
        ],
      ),
      body: Form(
        key: _formKey,
        child: ListView(
          padding: const EdgeInsets.all(16),
          children: [
            Row(
              children: [
                Expanded(
                  child: OutlinedButton.icon(
                    onPressed: _pickHeldOnDate,
                    icon: const Icon(Icons.calendar_month),
                    label: Text('तारीख: ${_heldOn.year}-${_heldOn.month}-${_heldOn.day}'),
                  ),
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: DropdownButtonFormField<String>(
                    initialValue: _mode,
                    decoration: const InputDecoration(labelText: 'परामर्श माध्यम', border: OutlineInputBorder()),
                    items: const [
                      DropdownMenuItem(value: 'call', child: Text('फ़ोन कॉल')),
                      DropdownMenuItem(value: 'whatsapp', child: Text('व्हाट्सएप')),
                      DropdownMenuItem(value: 'person', child: Text('व्यक्तिगत')),
                      DropdownMenuItem(value: 'other', child: Text('अन्य')),
                    ],
                    onChanged: (v) => setState(() => _mode = v ?? 'call'),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 12),
            TextFormField(
              controller: _subjectController,
              decoration: const InputDecoration(
                labelText: 'परामर्श का विषय (जैसे विवाह, नौकरी, स्वास्थ्य)',
                border: OutlineInputBorder(),
              ),
            ),
            const SizedBox(height: 12),
            TextFormField(
              controller: _notesController,
              maxLines: 4,
              decoration: const InputDecoration(
                labelText: 'परामर्श विवरण, फलादेश एवं उपाय (रत्न, मंत्र, दान) *',
                border: OutlineInputBorder(),
              ),
              validator: (v) => (v == null || v.trim().isEmpty) ? 'परामर्श विवरण अनिवार्य है' : null,
            ),
            const SizedBox(height: 12),
            Row(
              children: [
                Expanded(
                  child: TextFormField(
                    controller: _feeController,
                    keyboardType: const TextInputType.numberWithOptions(decimal: true),
                    decoration: const InputDecoration(
                      labelText: 'दक्षिणा / शुल्क (₹ में)',
                      prefixText: '₹ ',
                      border: OutlineInputBorder(),
                    ),
                    validator: (String? value) {
                      final String raw = value?.trim() ?? '';
                      if (raw.isEmpty) return null;
                      final double? fee = double.tryParse(raw);
                      if (fee == null) return 'संख्या दें';
                      if (fee < 0) return 'ऋणात्मक शुल्क नहीं';
                      return null;
                    },
                  ),
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: DropdownButtonFormField<String>(
                    initialValue: _status,
                    decoration: const InputDecoration(labelText: 'स्थिति', border: OutlineInputBorder()),
                    items: const [
                      DropdownMenuItem(value: 'done', child: Text('संपन्न')),
                      DropdownMenuItem(value: 'planned', child: Text('नियोजित')),
                      DropdownMenuItem(value: 'cancelled', child: Text('रद्द')),
                    ],
                    onChanged: (v) => setState(() => _status = v ?? 'done'),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 12),
            OutlinedButton.icon(
              onPressed: _pickFollowUpDate,
              icon: const Icon(Icons.notifications_active_outlined),
              label: Text(
                _followUpOn == null
                    ? 'अगली मुलाक़ात / फ़ॉलो-अप तारीख चुनें (ऐच्छिक)'
                    : 'फ़ॉलो-अप तारीख: ${_followUpOn!.year}-${_followUpOn!.month}-${_followUpOn!.day}',
              ),
            ),
            const SizedBox(height: 20),
            ElevatedButton(
              onPressed: _saving ? null : _save,
              style: ElevatedButton.styleFrom(
                minimumSize: const Size.fromHeight(48),
                backgroundColor: const Color(0xFF8A6D3B),
                foregroundColor: Colors.white,
              ),
              child: _saving
                  ? const CircularProgressIndicator(color: Colors.white)
                  : const Text('परामर्श सुरक्षित करें'),
            ),
          ],
        ),
      ),
    );
  }
}
