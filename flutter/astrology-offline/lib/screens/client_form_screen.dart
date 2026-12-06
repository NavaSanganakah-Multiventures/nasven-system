// Form screen for adding or editing a client in NASVEN Jyotish Offline.
// Rule 12 compliant (< 250 lines).

import 'package:flutter/material.dart';

import '../data/city.dart';
import '../widgets/city_picker.dart';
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
    _grandfatherController =
        TextEditingController(text: c?.grandfatherName ?? '');
    _placeController =
        TextEditingController(text: c?.placeName ?? 'उज्जैन, मध्य प्रदेश');
    _latController =
        TextEditingController(text: (c?.lat ?? 23.1765).toString());
    _lonController =
        TextEditingController(text: (c?.lon ?? 75.7885).toString());
    _tzController =
        TextEditingController(text: (c?.tzOffset ?? 5.5).toString());
    _descController = TextEditingController(text: c?.description ?? '');
    _gender = c?.gender ?? 'male';

    if (c != null) {
      // Legacy rows may not match the current format; a malformed value must
      // not crash the edit form.
      final DateTime? parsedDate = DateTime.tryParse(c.dob);
      if (parsedDate != null) {
        _dob = DateTime(parsedDate.year, parsedDate.month, parsedDate.day);
      }
      final List<String> tParts = c.tob.split(':');
      if (tParts.length >= 2) {
        final int? hour = int.tryParse(tParts[0]);
        final int? minute = int.tryParse(tParts[1]);
        if (hour != null && minute != null) {
          _tob = TimeOfDay(
            hour: hour.clamp(0, 23).toInt(),
            minute: minute.clamp(0, 59).toInt(),
          );
        }
      }
    }
  }

  String? _textOrNull(TextEditingController c) =>
      c.text.trim().isEmpty ? null : c.text.trim();

  @override
  void dispose() {
    for (final c in [
      _nameController,
      _fatherController,
      _motherController,
      _grandfatherController,
      _placeController,
      _latController,
      _lonController,
      _tzController,
      _descController,
    ]) {
      c.dispose();
    }
    super.dispose();
  }

  /// Fills place, coordinates and time zone from the bundled city directory.
  Future<void> _pickCity() async {
    final City? city = await showCityPicker(context);
    if (city == null || !mounted) return;
    setState(() {
      _placeController.text = city.placeLabel;
      _latController.text = city.latitude.toStringAsFixed(4);
      _lonController.text = city.longitude.toStringAsFixed(4);
      _tzController.text = city.tzOffset.toString();
    });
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
      final dobStr =
          '${_dob.year}-${_dob.month.toString().padLeft(2, '0')}-${_dob.day.toString().padLeft(2, '0')}';
      final tobStr =
          '${_tob.hour.toString().padLeft(2, '0')}:${_tob.minute.toString().padLeft(2, '0')}:00';

      final client = Client(
        id: widget.client?.id,
        name: _nameController.text.trim(),
        fatherName: _textOrNull(_fatherController),
        motherName: _textOrNull(_motherController),
        grandfatherName: _textOrNull(_grandfatherController),
        gender: _gender,
        dob: dobStr,
        tob: tobStr,
        tzOffset: double.tryParse(_tzController.text) ?? 5.5,
        placeName: _placeController.text.trim(),
        lat: double.tryParse(_latController.text) ?? 23.1765,
        lon: double.tryParse(_lonController.text) ?? 75.7885,
        description: _textOrNull(_descController),
        createdAt: widget.client?.createdAt ?? '',
        updatedAt: '',
      );

      Client? saved;
      if (widget.client == null) {
        final int id = await _repository.insertClient(client);
        saved = await _repository.getClient(id);
      } else {
        await _repository.updateClient(client);
        if (client.id != null) {
          saved = await _repository.getClient(client.id!);
        }
      }

      if (mounted) Navigator.of(context).pop(saved ?? client);
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  Widget _input(TextEditingController c, String l,
      {int lines = 1, String? Function(String?)? validator}) {
    return TextFormField(
      controller: c,
      maxLines: lines,
      validator: validator,
      decoration:
          InputDecoration(labelText: l, border: const OutlineInputBorder()),
    );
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
            _input(_nameController, 'जातक का नाम *',
                validator: (v) =>
                    (v == null || v.trim().isEmpty) ? 'नाम अनिवार्य है' : null),
            const SizedBox(height: 12),
            Row(
              children: [
                Expanded(child: _input(_fatherController, 'पिता का नाम')),
                const SizedBox(width: 8),
                Expanded(child: _input(_motherController, 'माता का नाम')),
              ],
            ),
            const SizedBox(height: 12),
            _input(_grandfatherController, 'दादाजी का नाम'),
            const SizedBox(height: 12),
            DropdownButtonFormField<String>(
              initialValue: _gender,
              decoration: const InputDecoration(
                  labelText: 'लिंग', border: OutlineInputBorder()),
              items: const [
                DropdownMenuItem(value: 'male', child: Text('पुरुष (Male)')),
                DropdownMenuItem(
                    value: 'female', child: Text('महिला (Female)')),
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
            Row(
              children: [
                Expanded(
                  child: _input(_placeController, 'जन्म स्थान *',
                      validator: (v) => (v == null || v.trim().isEmpty)
                          ? 'जन्म स्थान अनिवार्य है'
                          : null),
                ),
                const SizedBox(width: 8),
                Padding(
                  padding: const EdgeInsets.only(top: 4),
                  child: OutlinedButton.icon(
                    onPressed: _pickCity,
                    icon: const Icon(Icons.travel_explore, size: 18),
                    label: const Text('खोजें'),
                  ),
                ),
              ],
            ),
            const SizedBox(height: 12),
            LayoutBuilder(
              builder: (context, constraints) {
                final Widget lat = TextFormField(
                  controller: _latController,
                  keyboardType:
                      const TextInputType.numberWithOptions(decimal: true),
                  decoration:
                      const InputDecoration(labelText: 'अक्षांश (Lat) *'),
                  validator: (v) {
                    final double? d = double.tryParse(v ?? '');
                    if (d == null) return 'संख्या दें';
                    if (d < -90 || d > 90) return '-90 से 90 के बीच';
                    return null;
                  },
                );
                final Widget lon = TextFormField(
                  controller: _lonController,
                  keyboardType:
                      const TextInputType.numberWithOptions(decimal: true),
                  decoration:
                      const InputDecoration(labelText: 'देशांतर (Lon) *'),
                  validator: (v) {
                    final double? d = double.tryParse(v ?? '');
                    if (d == null) return 'संख्या दें';
                    if (d < -180 || d > 180) return '-180 से 180 के बीच';
                    return null;
                  },
                );
                final Widget tz = TextFormField(
                  controller: _tzController,
                  keyboardType:
                      const TextInputType.numberWithOptions(decimal: true),
                  decoration: const InputDecoration(labelText: 'TZ (+5.5)'),
                  validator: (v) {
                    if (v == null || v.trim().isEmpty) {
                      return null; // defaults to +5.5
                    }
                    final double? d = double.tryParse(v);
                    if (d == null) return 'संख्या दें';
                    if (d < -12 || d > 14) return '-12 से 14 के बीच';
                    return null;
                  },
                );

                // Three fields side by side squeeze to unreadable widths on a
                // 320 dp phone, so they stack below 380 dp.
                if (constraints.maxWidth < 380) {
                  return Column(
                    children: <Widget>[
                      lat,
                      const SizedBox(height: 8),
                      lon,
                      const SizedBox(height: 8),
                      tz,
                    ],
                  );
                }
                return Row(
                  children: <Widget>[
                    Expanded(child: lat),
                    const SizedBox(width: 8),
                    Expanded(child: lon),
                    const SizedBox(width: 8),
                    SizedBox(width: 96, child: tz),
                  ],
                );
              },
            ),
            const SizedBox(height: 12),
            _input(_descController, 'विशेष टिप्पणी / प्रश्न', lines: 3),
            const SizedBox(height: 20),
            ElevatedButton(
              onPressed: _saving ? null : _save,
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
