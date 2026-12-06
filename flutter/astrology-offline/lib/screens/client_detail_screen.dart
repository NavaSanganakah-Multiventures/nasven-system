// Client detail overview screen for NASVEN Jyotish Offline.

import 'package:flutter/material.dart';
import '../data/client.dart';
import '../data/client_repository.dart';
import '../data/consultation_client_repository.dart';
import '../data/geo_format.dart';
import '../widgets/client_consultations_card.dart';
import 'chart_screen.dart';
import 'client_form_screen.dart';
import 'consultation_form_screen.dart';
import 'report_preview_screen.dart';

class ClientDetailScreen extends StatefulWidget {
  const ClientDetailScreen({super.key, required this.clientId});

  final int clientId;

  @override
  State<ClientDetailScreen> createState() => _ClientDetailScreenState();
}

class _ClientDetailScreenState extends State<ClientDetailScreen> {
  final _repository = ClientRepository();
  final _fees = ConsultationClientRepository();
  Client? _client;
  int _totalFeesPaise = 0;
  int _monthFeesPaise = 0;
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _loadClient();
  }

  Future<void> _loadClient() async {
    setState(() => _loading = true);
    try {
      final c = await _repository.getClient(widget.clientId);
      final int total = await _fees.getFeesForClient(widget.clientId);
      final int month = await _fees.getFeesForClientThisMonth(
        widget.clientId,
        DateTime.now(),
      );
      if (mounted) {
        setState(() {
          _client = c;
          _totalFeesPaise = total;
          _monthFeesPaise = month;
        });
      }
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _toggleArchive() async {
    if (_client == null) return;
    final newArchived = !_client!.isArchived;
    await _repository.setArchived(_client!.id!, newArchived);
    await _loadClient();
    if (mounted) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(newArchived
              ? 'जातक को संग्रहित कर दिया गया।'
              : 'जातक को पुनः सक्रिय कर दिया गया।'),
        ),
      );
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_loading) {
      return const Scaffold(body: Center(child: CircularProgressIndicator()));
    }
    final client = _client;
    if (client == null) {
      return Scaffold(
        appBar: AppBar(title: const Text('जातक विवरण')),
        body: const Center(child: Text('जातक नहीं मिला')),
      );
    }

    return Scaffold(
      appBar: AppBar(
        title: Text(client.name),
        actions: [
          IconButton(
            icon: const Icon(Icons.note_add_outlined),
            tooltip: 'परामर्श जोड़ें',
            onPressed: () async {
              await Navigator.of(context).push<bool>(
                MaterialPageRoute(
                  builder: (_) => ConsultationFormScreen(
                    clientId: client.id!,
                    clientName: client.name,
                  ),
                ),
              );
              await _loadClient();
            },
          ),
          IconButton(
            icon: const Icon(Icons.edit_outlined),
            tooltip: 'विवरण सुधारें',
            onPressed: () async {
              final Client? updated = await Navigator.of(context).push<Client>(
                MaterialPageRoute(
                    builder: (_) => ClientFormScreen(client: client)),
              );
              if (updated != null) await _loadClient();
            },
          ),
          IconButton(
            icon: Icon(client.isArchived
                ? Icons.unarchive_outlined
                : Icons.archive_outlined),
            tooltip: client.isArchived ? 'सक्रिय करें' : 'संग्रहित करें',
            onPressed: () async {
              await _toggleArchive();
            },
          ),
        ],
      ),
      body: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          _buildHeaderCard(client),
          const SizedBox(height: 16),
          _buildActionButtons(client),
          const SizedBox(height: 12),
          _buildFeeCard(),
          const SizedBox(height: 12),
          _buildInfoSection('पारिवारिक विवरण', [
            _buildInfoRow('पिता का नाम', client.fatherName ?? '—'),
            _buildInfoRow('माता का नाम', client.motherName ?? '—'),
            _buildInfoRow('दादाजी का नाम', client.grandfatherName ?? '—'),
          ]),
          const SizedBox(height: 12),
          _buildInfoSection('जन्म एवं भौगोलिक विवरण', [
            _buildInfoRow('जन्म तिथि', client.dob),
            _buildInfoRow('जन्म समय', client.tob),
            _buildInfoRow('जन्म स्थान', client.placeName),
            _buildInfoRow(
              'निर्देशांक',
              '${formatLatitude(client.lat)}, ${formatLongitude(client.lon)}',
            ),
            _buildInfoRow('टाइमज़ोन', formatUtcOffset(client.tzOffset)),
          ]),
          if (client.description != null && client.description!.isNotEmpty) ...[
            const SizedBox(height: 12),
            _buildInfoSection('विशेष टिप्पणी / प्रश्न', [
              Padding(
                padding: const EdgeInsets.symmetric(vertical: 4),
                child: Text(client.description!,
                    style: const TextStyle(fontSize: 14)),
              ),
            ]),
          ],
          const SizedBox(height: 12),
          ClientConsultationsCard(client: client),
        ],
      ),
    );
  }

  Widget _buildHeaderCard(Client client) {
    final colors = Theme.of(context).colorScheme;
    return Card(
      elevation: 0,
      color: colors.primaryContainer.withAlpha(80),
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(16),
        side: BorderSide(color: colors.primary.withAlpha(50)),
      ),
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Row(
          children: [
            CircleAvatar(
              radius: 30,
              backgroundColor: colors.primary,
              foregroundColor: colors.onPrimary,
              child: Text(
                client.name.isNotEmpty ? client.name[0] : 'ज',
                style:
                    const TextStyle(fontSize: 24, fontWeight: FontWeight.bold),
              ),
            ),
            const SizedBox(width: 16),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(client.name,
                      style: const TextStyle(
                          fontSize: 20, fontWeight: FontWeight.bold)),
                  const SizedBox(height: 4),
                  Text('${client.placeName} · ${client.dob}',
                      style: TextStyle(color: colors.onSurfaceVariant)),
                  if (client.isArchived)
                    const Padding(
                      padding: EdgeInsets.only(top: 4),
                      child: Text('संग्रहीत (Archived)',
                          style: TextStyle(
                              color: Colors.red,
                              fontWeight: FontWeight.bold,
                              fontSize: 12)),
                    ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildActionButtons(Client client) {
    final colors = Theme.of(context).colorScheme;
    return Column(
      children: [
        ElevatedButton.icon(
          onPressed: () {
            Navigator.of(context).push(
                MaterialPageRoute(builder: (_) => ChartScreen(client: client)));
          },
          icon: const Icon(Icons.auto_awesome),
          label: const Text('कुण्डली देखें (View Kundali)'),
          style: ElevatedButton.styleFrom(
            minimumSize: const Size.fromHeight(48),
            backgroundColor: colors.primary,
            foregroundColor: colors.onPrimary,
            shape:
                RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
          ),
        ),
        const SizedBox(height: 8),
        OutlinedButton.icon(
          onPressed: () {
            Navigator.of(context).push(MaterialPageRoute(
                builder: (_) => ReportPreviewScreen(client: client)));
          },
          icon: const Icon(Icons.print_outlined),
          label: const Text('प्रिंट / PDF रिपोर्ट (Print / PDF Report)'),
          style: OutlinedButton.styleFrom(
            minimumSize: const Size.fromHeight(48),
            shape:
                RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
          ),
        ),
      ],
    );
  }

  Widget _buildFeeCard() {
    final ColorScheme colors = Theme.of(context).colorScheme;
    final String total = (_totalFeesPaise / 100).toStringAsFixed(0);
    final String month = (_monthFeesPaise / 100).toStringAsFixed(0);
    return Card(
      elevation: 0,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(12),
        side: BorderSide(color: colors.outline),
      ),
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Row(
          children: [
            Icon(Icons.receipt_long_outlined, color: colors.secondary),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text(
                    'दक्षिणा / शुल्क',
                    style: TextStyle(fontWeight: FontWeight.bold, fontSize: 15),
                  ),
                  const SizedBox(height: 2),
                  Text(
                    'कुल: ₹$total · इस माह: ₹$month',
                    style:
                        TextStyle(fontSize: 13, color: colors.onSurfaceVariant),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildInfoSection(String title, List<Widget> children) {
    return Card(
      elevation: 0,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(12),
        side: BorderSide(color: Theme.of(context).colorScheme.outline),
      ),
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(title,
                style:
                    const TextStyle(fontWeight: FontWeight.bold, fontSize: 15)),
            const Divider(height: 16),
            ...children,
          ],
        ),
      ),
    );
  }

  Widget _buildInfoRow(String label, String value) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 4),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          Text(label,
              style: TextStyle(
                  color: Theme.of(context).colorScheme.onSurfaceVariant)),
          Text(value, style: const TextStyle(fontWeight: FontWeight.w600)),
        ],
      ),
    );
  }
}
