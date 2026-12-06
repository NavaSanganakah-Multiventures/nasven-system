// Consultations Card component for Client Detail view.
// NASVEN Jyotish Offline.

import 'package:flutter/material.dart';
import '../data/client.dart';
import '../data/consultation.dart';
import '../data/consultation_client_repository.dart';
import '../screens/consultation_form_screen.dart';

class ClientConsultationsCard extends StatefulWidget {
  const ClientConsultationsCard({super.key, required this.client});

  final Client client;

  @override
  State<ClientConsultationsCard> createState() => _ClientConsultationsCardState();
}

class _ClientConsultationsCardState extends State<ClientConsultationsCard> {
  final _repository = ConsultationClientRepository();
  List<Consultation> _consultations = [];
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _loadConsultations();
  }

  Future<void> _loadConsultations() async {
    setState(() => _loading = true);
    try {
      final list = await _repository.getConsultationsByClient(widget.client.id!);
      if (mounted) setState(() => _consultations = list);
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final colors = Theme.of(context).colorScheme;
    return Card(
      elevation: 0,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(12),
        side: BorderSide(color: colors.outline),
      ),
      child: Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                const Text('परामर्श इतिहास', style: TextStyle(fontWeight: FontWeight.bold, fontSize: 15)),
                TextButton.icon(
                  onPressed: () async {
                    final added = await Navigator.of(context).push<bool>(
                      MaterialPageRoute(
                        builder: (_) => ConsultationFormScreen(
                          clientId: widget.client.id!,
                          clientName: widget.client.name,
                        ),
                      ),
                    );
                    if (added == true) await _loadConsultations();
                  },
                  icon: const Icon(Icons.add, size: 16),
                  label: const Text('परामर्श जोड़ें'),
                ),
              ],
            ),
            const Divider(height: 12),
            if (_loading)
              const Center(child: Padding(padding: EdgeInsets.all(8), child: CircularProgressIndicator()))
            else if (_consultations.isEmpty)
              Padding(
                padding: const EdgeInsets.symmetric(vertical: 8),
                child: Text('कोई परामर्श दर्ज नहीं है।', style: TextStyle(color: colors.onSurfaceVariant)),
              )
            else
              ..._consultations.map((c) => _buildConsultationRow(context, c)),
          ],
        ),
      ),
    );
  }

  Widget _buildConsultationRow(BuildContext context, Consultation c) {
    final colors = Theme.of(context).colorScheme;
    return Container(
      margin: const EdgeInsets.only(bottom: 8),
      padding: const EdgeInsets.all(8),
      decoration: BoxDecoration(
        color: colors.primaryContainer.withAlpha(50),
        borderRadius: BorderRadius.circular(8),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text(
                '${c.heldOn} · ${c.modeHindi}',
                style: const TextStyle(fontWeight: FontWeight.bold, fontSize: 13),
              ),
              Text(
                '₹ ${c.feeRupees.toStringAsFixed(0)}',
                style: const TextStyle(fontWeight: FontWeight.bold, color: Colors.green),
              ),
            ],
          ),
          if (c.subject != null) ...[
            const SizedBox(height: 2),
            Text('विषय: ${c.subject!}', style: const TextStyle(fontSize: 12, fontWeight: FontWeight.w600)),
          ],
          if (c.notes != null) ...[
            const SizedBox(height: 2),
            Text(c.notes!, maxLines: 2, overflow: TextOverflow.ellipsis, style: const TextStyle(fontSize: 12)),
          ],
          if (c.followUpOn != null) ...[
            const SizedBox(height: 2),
            Text('फ़ॉलो-अप: ${c.followUpOn!}', style: TextStyle(fontSize: 11, color: colors.primary)),
          ],
        ],
      ),
    );
  }
}
