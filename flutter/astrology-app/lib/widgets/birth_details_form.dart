import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../models/birth_details.dart';
import '../theme/app_theme.dart';

/// Reusable birth-details form: name, date, time and a city picker.
/// Used by kundli, matchmaking, and deep report screens.
class BirthDetailsForm extends StatefulWidget {
  const BirthDetailsForm({
    super.key,
    required this.onSubmitted,
    this.submitLabel = 'गणना करें',
    this.nameLabel = 'नाम',
    this.buttonIcon,
  });

  final ValueChanged<BirthDetails> onSubmitted;
  final String submitLabel;
  final String nameLabel;
  final IconData? buttonIcon;

  @override
  State<BirthDetailsForm> createState() => _BirthDetailsFormState();
}

class _BirthDetailsFormState extends State<BirthDetailsForm> {
  final _formKey = GlobalKey<FormState>();
  final _name = TextEditingController();
  final _date = TextEditingController();
  final _time = TextEditingController();
  late final TextEditingController _cityController =
      TextEditingController(text: _city.nameHindi);
  City _city = kPopularCities.first;

  Future<void> _pickDate() async {
    final picked = await showDatePicker(
      context: context,
      initialDate: DateTime(1995, 6, 15),
      firstDate: DateTime(1900),
      lastDate: DateTime.now(),
      helpText: 'जन्म तिथि चुनें',
    );
    if (picked != null) {
      final m = picked.month.toString().padLeft(2, '0');
      final d = picked.day.toString().padLeft(2, '0');
      _date.text = '${picked.year}-$m-$d';
    }
  }

  Future<void> _pickTime() async {
    final picked = await showTimePicker(
      context: context,
      initialTime: const TimeOfDay(hour: 12, minute: 0),
      helpText: 'जन्म समय चुनें',
    );
    if (picked != null) {
      _time.text =
          '${picked.hour.toString().padLeft(2, '0')}:${picked.minute.toString().padLeft(2, '0')}';
    }
  }

  Future<void> _pickCity() async {
    final selected = await showModalBottomSheet<City>(
      context: context,
      isScrollControlled: true,
      backgroundColor: AppColors.surface,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(24)),
      ),
      builder: (context) => SafeArea(
        child: ConstrainedBox(
          constraints: BoxConstraints(
            maxHeight: MediaQuery.sizeOf(context).height * 0.7,
          ),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Padding(
                padding: EdgeInsets.fromLTRB(20, 16, 20, 8),
                child: Align(
                  alignment: Alignment.centerLeft,
                  child: Text(
                    'जन्म स्थान चुनें',
                    style: TextStyle(fontSize: 16, fontWeight: FontWeight.w800),
                  ),
                ),
              ),
              const Divider(),
              Flexible(
                child: ListView.builder(
                  shrinkWrap: true,
                  itemCount: kPopularCities.length,
                  itemBuilder: (context, i) {
                    final city = kPopularCities[i];
                    return ListTile(
                      title: Text(city.nameHindi),
                      subtitle: Text(city.name,
                          style: const TextStyle(
                              fontSize: 12, color: AppColors.textSecondary)),
                      selected: city == _city,
                      trailing: city == _city
                          ? const Icon(Icons.check_circle,
                              color: AppColors.amber, size: 20)
                          : null,
                      onTap: () => Navigator.pop(context, city),
                    );
                  },
                ),
              ),
            ],
          ),
        ),
      ),
    );
    if (selected != null && mounted) {
      setState(() {
        _city = selected;
        _cityController.text = selected.nameHindi;
      });
    }
  }

  void _submit() {
    if (_formKey.currentState!.validate()) {
      widget.onSubmitted(BirthDetails(
        name: _name.text.trim(),
        date: _date.text,
        time: _time.text,
        city: _city,
      ));
    }
  }

  @override
  void dispose() {
    _name.dispose();
    _date.dispose();
    _time.dispose();
    _cityController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return Form(
      key: _formKey,
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          TextFormField(
            controller: _name,
            decoration: InputDecoration(labelText: widget.nameLabel),
            validator: (v) =>
                v != null && v.trim().isNotEmpty ? null : 'नाम दर्ज करें',
          ),
          const SizedBox(height: 14),
          GestureDetector(
            onTap: _pickDate,
            child: AbsorbPointer(
              child: TextFormField(
                controller: _date,
                decoration: const InputDecoration(
                  labelText: 'जन्म तिथि',
                  hintText: 'YYYY-MM-DD',
                  suffixIcon: Icon(Icons.calendar_today, size: 18),
                ),
                inputFormatters: [FilteringTextInputFormatter.digitsOnly],
                validator: (v) => (v != null && v.length == 10) || (_dateIsPicked)
                    ? null
                    : 'तिथि चुनें',
              ),
            ),
          ),
          const SizedBox(height: 14),
          GestureDetector(
            onTap: _pickTime,
            child: AbsorbPointer(
              child: TextFormField(
                controller: _time,
                decoration: const InputDecoration(
                  labelText: 'जन्म समय',
                  hintText: 'HH:MM (24 घंटे)',
                  suffixIcon: Icon(Icons.schedule, size: 18),
                ),
                validator: (v) =>
                    v != null && v.contains(':') ? null : 'समय चुनें',
              ),
            ),
          ),
          const SizedBox(height: 14),
          GestureDetector(
            onTap: _pickCity,
            child: AbsorbPointer(
              child: TextFormField(
                controller: _cityController,
                decoration: const InputDecoration(
                  labelText: 'जन्म स्थान',
                  suffixIcon: Icon(Icons.location_on, size: 18),
                ),
              ),
            ),
          ),
          const SizedBox(height: 20),
          widget.buttonIcon != null
              ? FilledButton.icon(
                  onPressed: _submit,
                  icon: Icon(widget.buttonIcon, size: 18),
                  label: Text(widget.submitLabel),
                )
              : FilledButton(
                  onPressed: _submit,
                  child: Text(widget.submitLabel),
                ),
        ],
      ),
    );
  }

  bool get _dateIsPicked => _date.text.length == 10;
}
