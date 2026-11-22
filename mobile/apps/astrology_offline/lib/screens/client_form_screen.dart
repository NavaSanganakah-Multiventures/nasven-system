// Form screen for adding or editing a client in NASVEN Jyotish Offline.

import 'package:flutter/material.dart';
import '../data/client.dart';
import '../data/client_repository.dart';

class ClientFormScreen extends StatefulWidget {
  const ClientFormScreen({super.key, this.client});

  final Client? client;

  @override
  State<ClientFormScreen> createState() => _ClientFormScreenState();
}

class _ClientFormScreenState extends State<ClientFormScreen> {
  final _formKey = GlobalKey<FormState>();
  final _repository = ClientRepository();

  late final TextEditingController _nameController;
  late final TextEditingController _fatherController;
  late final TextEditingController _motherController;
  late final TextEditingController _grandfatherController;
  late final TextEditingController _placeController;
  late final TextEditingController _latController;
  late final TextEditingController _lonController;
  late final TextEditingController _tzController;
  late final TextEditingController _descController;

  String? _gender;
  DateTime _dob = DateTime(1995, 1, 1);
  TimeOfDay _tob = const TimeOfDay(hour: 12, minute: 0);
  bool _saving = false;

  @override
  void initState() {
    super.initState();
    final c = widget.client;
    _nameController = TextEditingController(text: c?.name ?? '');
    _fatherController = TextEditingController(text: c?.fatherName ?? '');
    _motherController = TextEditingController(text: c?.motherName ?? '');
    _grandfatherController = TextEditingController(text: c?.grandfatherName ?? '');
    _placeController = TextEditingController(text: c?.placeName ?? 'उज्जैन, मध्य प्रदेश');
    _latController = TextEditingController(text: (c?.lat ?? 23.1765).toString());
    _lonController = TextEditingController(text: (c?.lon ?? 75.7885).toString());
    _tzController = TextEditingController(text: (c?.tzOffset ?? 5.5).toString());
    _descController = TextEditingController(text: c?.description ?? '');
    _gender = c?.gender ?? 'male';

    if (c != null) {
      final dParts = c.dob.split('-').map(int.parse).toList();
      _dob = DateTime(dParts[0], dParts[1], dParts[2]);
      final tParts = c.tob.split(':').map(int.parse).toList();
      _tob = TimeOfDay(hour: tParts[0], minute: tParts[1]);
    }
  }

  @override
  void dispose() {
    _nameController.dispose();
    _fatherController.dispose();
    _motherController.dispose();
    _grandfatherController.dispose();
    _placeController.dispose();
    _latController.dispose();
    _lonController.dispose();
    _tzController.dispose();
    _descController.dispose();
    super.dispose();
  }

  Future<void> _pickDate() async {
    final picked = await showDatePicker(
      context: context,
      initialDate: _dob,
      firstDate: DateTime(1900),
      lastDate: DateTime.now().add(const Duration(days: 365)),
    );
    if (picked != null) setState(() => _dob = picked);
  }

  Future<void> _pickTime() async {
    final picked = await showTimePicker(context: context, initialTime: _tob);
    if (picked != null) setState(() => _tob = picked);
  }

  Future<void> _save() async {
    if (!_formKey.currentState!.validate()) return;
    setState(() => _saving = true);

    try {
      final dobStr = '${_dob.year.toString().padLeft(4, '0')}-'
          '${_dob.month.toString().padLeft(2, '0')}-'
          '${_dob.day.toString().padLeft(2, '0')}';
      final tobStr = '${_tob.hour.toString().padLeft(2, '0')}:'
          '${_tob.minute.toString().padLeft(2, '0')}:00';

      final client = Client(
        id: widget.client?.id,
        name: _nameController.text.trim(),
        fatherName: _fatherController.text.trim().isEmpty ? null : _fatherController.text.trim(),
        motherName: _motherController.text.trim().isEmpty ? null : _motherController.text.trim(),
        grandfatherName: _grandfatherController.text.trim().isEmpty ? null : _grandfatherController.text.trim(),
        gender: _gender,
        dob: dobStr,
        tob: tobStr,
        tzOffset: double.tryParse(_tzController.text) ?? 5.5,
        placeName: _placeController.text.trim(),
        lat: double.tryParse(_latController.text) ?? 23.1765,
        lon: double.tryParse(_lonController.text) ?? 75.7885,
        description: _descController.text.trim().isEmpty ? null : _descController.text.trim(),
        createdAt: widget.client?.createdAt ?? '',
        updatedAt: '',
      );

      if (widget.client == null) {
        await _repository.insertClient(client);
      } else {
        await _repository.updateClient(client);
      }

      if (mounted) Navigator.of(context).pop(true);
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final isEdit = widget.client != null;
    return Scaffold(
      appBar: AppBar(
        title: Text(isEdit ? 'जातक विवरण सुधार' : 'नया जातक जोड़ें'),
        actions: [
          IconButton(
            icon: const Icon(Icons.check),
            tooltip: 'सुरक्षित करें',
            onPressed: _saving ? null : _save,
          ),
        ],
      ),
      body: Form(
        key: _formKey,
        child: ListView(
          padding: const EdgeInsets.all(16),
          children: [
            TextFormField(
              controller: _nameController,
              decoration: const InputDecoration(labelText: 'जातक का नाम *', border: OutlineInputBorder()),
              validator: (v) => (v == null || v.trim().isEmpty) ? 'नाम अनिवार्य है' : null,
            ),
            const SizedBox(height: 12),
            Row(
              children: [
                Expanded(
                  child: TextFormField(
                    controller: _fatherController,
                    decoration: const InputDecoration(labelText: 'पिता का नाम', border: OutlineInputBorder()),
                  ),
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: TextFormField(
                    controller: _motherController,
                    decoration: const InputDecoration(labelText: 'माता का नाम', border: OutlineInputBorder()),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 12),
            TextFormField(
              controller: _grandfatherController,
              decoration: const InputDecoration(labelText: 'दादाजी का नाम', border: OutlineInputBorder()),
            ),
            const SizedBox(height: 12),
            DropdownButtonFormField<String>(
              initialValue: _gender,
              decoration: const InputDecoration(labelText: 'लिंग', border: OutlineInputBorder()),
              items: const [
                DropdownMenuItem(value: 'male', child: Text('पुरुष (Male)')),
                DropdownMenuItem(value: 'female', child: Text('महिला (Female)')),
                DropdownMenuItem(value: 'other', child: Text('अन्य (Other)')),
              ],
              onChanged: (v) => setState(() => _gender = v),
            ),
            const SizedBox(height: 12),
            Row(
              children: [
                Expanded(
                  child: OutlinedButton.icon(
                    onPressed: _pickDate,
                    icon: const Icon(Icons.calendar_month),
                    label: Text('जन्म: ${_dob.year}-${_dob.month}-${_dob.day}'),
                  ),
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: OutlinedButton.icon(
                    onPressed: _pickTime,
                    icon: const Icon(Icons.access_time),
                    label: Text('समय: ${_tob.format(context)}'),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 12),
            TextFormField(
              controller: _placeController,
              decoration: const InputDecoration(labelText: 'जन्म स्थान *', border: OutlineInputBorder()),
              validator: (v) => (v == null || v.trim().isEmpty) ? 'जन्म स्थान अनिवार्य है' : null,
            ),
            const SizedBox(height: 12),
            Row(
              children: [
                Expanded(
                  child: TextFormField(
                    controller: _latController,
                    keyboardType: const TextInputType.numberWithOptions(decimal: true),
                    decoration: const InputDecoration(labelText: 'अक्षांश (Lat) *', border: OutlineInputBorder()),
                    validator: (v) => double.tryParse(v ?? '') == null ? 'संख्या दें' : null,
                  ),
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: TextFormField(
                    controller: _lonController,
                    keyboardType: const TextInputType.numberWithOptions(decimal: true),
                    decoration: const InputDecoration(labelText: 'देशांतर (Lon) *', border: OutlineInputBorder()),
                    validator: (v) => double.tryParse(v ?? '') == null ? 'संख्या दें' : null,
                  ),
                ),
                const SizedBox(width: 8),
                SizedBox(
                  width: 85,
                  child: TextFormField(
                    controller: _tzController,
                    keyboardType: const TextInputType.numberWithOptions(decimal: true),
                    decoration: const InputDecoration(labelText: 'TZ (+5.5)', border: OutlineInputBorder()),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 12),
            TextFormField(
              controller: _descController,
              maxLines: 3,
              decoration: const InputDecoration(labelText: 'विशेष टिप्पणी / प्रश्न', border: OutlineInputBorder()),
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
                  : Text(isEdit ? 'सुधार सुरक्षित करें' : 'जातक जोड़ें'),
            ),
          ],
        ),
      ),
    );
  }
}
