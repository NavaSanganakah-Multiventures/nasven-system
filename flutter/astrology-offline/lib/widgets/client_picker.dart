// A searchable client picker for the match screen.
//
// A professional with hundreds of jatakas should not scroll a dropdown. The
// sheet filters by name, place or birth date as the astrologer types.

import 'package:flutter/material.dart';

import '../data/client.dart';
import '../theme/design_tokens.dart';

Future<Client?> showClientPicker(
  BuildContext context,
  List<Client> clients, {
  String title = 'जातक चुनें',
}) {
  return showModalBottomSheet<Client>(
    context: context,
    isScrollControlled: true,
    useSafeArea: true,
    builder: (_) => _ClientPickerSheet(clients: clients, title: title),
  );
}

class _ClientPickerSheet extends StatefulWidget {
  const _ClientPickerSheet({required this.clients, required this.title});

  final List<Client> clients;
  final String title;

  @override
  State<_ClientPickerSheet> createState() => _ClientPickerSheetState();
}

class _ClientPickerSheetState extends State<_ClientPickerSheet> {
  final TextEditingController _search = TextEditingController();
  late List<Client> _filtered = widget.clients;

  @override
  void dispose() {
    _search.dispose();
    super.dispose();
  }

  void _onChanged(String value) {
    final String query = value.trim().toLowerCase();
    setState(() {
      _filtered = query.isEmpty
          ? widget.clients
          : widget.clients.where((Client c) {
              return c.name.toLowerCase().contains(query) ||
                  c.placeName.toLowerCase().contains(query) ||
                  c.dob.contains(query);
            }).toList();
    });
  }

  @override
  Widget build(BuildContext context) {
    final ColorScheme colors = Theme.of(context).colorScheme;
    return Padding(
      padding:
          EdgeInsets.only(bottom: MediaQuery.of(context).viewInsets.bottom),
      child: SizedBox(
        height: MediaQuery.of(context).size.height * 0.8,
        child: Column(
          children: <Widget>[
            const SizedBox(height: AppSpace.xs),
            Container(
              width: 36,
              height: 4,
              decoration: BoxDecoration(
                color: colors.outlineVariant,
                borderRadius: AppRadius.chip,
              ),
            ),
            Padding(
              padding: const EdgeInsets.fromLTRB(
                AppSpace.md,
                AppSpace.sm,
                AppSpace.xs,
                AppSpace.xs,
              ),
              child: Row(
                children: <Widget>[
                  Expanded(
                      child:
                          Text(widget.title, style: AppType.text.titleLarge)),
                  IconButton(
                    tooltip: 'बंद करें',
                    icon: const Icon(Icons.close),
                    onPressed: () => Navigator.of(context).pop(),
                  ),
                ],
              ),
            ),
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: AppSpace.md),
              child: TextField(
                controller: _search,
                autofocus: true,
                decoration: const InputDecoration(
                  hintText: 'नाम, स्थान या जन्म तिथि से खोजें',
                  prefixIcon: Icon(Icons.search),
                ),
                onChanged: _onChanged,
              ),
            ),
            const SizedBox(height: AppSpace.xs),
            Expanded(
              child: _filtered.isEmpty
                  ? Center(
                      child: Text(
                        'कोई जातक नहीं मिला',
                        style: AppType.text.bodySmall
                            ?.copyWith(color: colors.onSurfaceVariant),
                      ),
                    )
                  : ListView.separated(
                      itemCount: _filtered.length,
                      separatorBuilder: (_, __) => const Divider(height: 1),
                      itemBuilder: (BuildContext context, int index) {
                        final Client c = _filtered[index];
                        return ListTile(
                          leading: CircleAvatar(
                            backgroundColor:
                                colors.primary.withValues(alpha: 0.10),
                            foregroundColor: colors.primary,
                            child: Text(
                                c.name.isEmpty ? 'ज' : c.name.characters.first),
                          ),
                          title: Text(c.name),
                          subtitle: Text(
                            '${c.dob} · ${c.placeName}',
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                          ),
                          trailing: const Icon(Icons.chevron_right),
                          onTap: () => Navigator.of(context).pop(c),
                        );
                      },
                    ),
            ),
          ],
        ),
      ),
    );
  }
}
