// Client list screen for NASVEN Jyotish Offline.
//
// Shows all active clients with instant search and archive filtering.

import 'package:flutter/material.dart';
import '../data/client.dart';
import '../data/client_repository.dart';
import 'client_detail_screen.dart';
import 'client_form_screen.dart';
import 'reminders_screen.dart';
import 'backup_screen.dart';
import 'setup_screen.dart';

class ClientsScreen extends StatefulWidget {
  const ClientsScreen({super.key});

  @override
  State<ClientsScreen> createState() => _ClientsScreenState();
}

class _ClientsScreenState extends State<ClientsScreen> {
  final _repository = ClientRepository();
  final _searchController = TextEditingController();

  List<Client> _clients = [];
  bool _loading = true;
  bool _showArchived = false;

  @override
  void initState() {
    super.initState();
    _loadClients();
  }

  @override
  void dispose() {
    _searchController.dispose();
    super.dispose();
  }

  Future<void> _loadClients() async {
    setState(() => _loading = true);
    try {
      final list = await _repository.getClients(
        search: _searchController.text,
        showArchived: _showArchived,
      );
      if (mounted) setState(() => _clients = list);
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: Text(_showArchived ? 'संग्रहीत जातक' : 'NASVEN ज्योतिष'),
        actions: [
          IconButton(
            icon: Icon(_showArchived ? Icons.people_outline : Icons.archive_outlined),
            tooltip: _showArchived ? 'सक्रिय जातक' : 'संग्रहीत जातक',
            onPressed: () {
              setState(() => _showArchived = !_showArchived);
              _loadClients();
            },
          ),
          IconButton(
            icon: const Icon(Icons.notifications_none),
            tooltip: 'स्मरण व फ़ॉलो-अप (Reminders)',
            onPressed: () => Navigator.of(context).push(
              MaterialPageRoute(builder: (_) => const RemindersScreen()),
            ),
          ),
          IconButton(
            icon: const Icon(Icons.account_circle_outlined),
            tooltip: 'ज्योतिषी प्रोफ़ाइल',
            onPressed: () => Navigator.of(context).push(
              MaterialPageRoute(builder: (_) => const SetupScreen()),
            ),
          ),
          IconButton(
            icon: const Icon(Icons.settings_backup_restore),
            tooltip: 'बैकअप एवं सिंक सेटिंग्स',
            onPressed: () => Navigator.of(context).push(
              MaterialPageRoute(builder: (_) => const BackupScreen()),
            ),
          ),
        ],
      ),
      body: Column(
        children: [
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
            child: TextField(
              controller: _searchController,
              decoration: InputDecoration(
                hintText: 'नाम, स्थान या पिता के नाम से खोजें...',
                prefixIcon: const Icon(Icons.search),
                suffixIcon: _searchController.text.isNotEmpty
                    ? IconButton(
                        icon: const Icon(Icons.clear),
                        onPressed: () {
                          _searchController.clear();
                          _loadClients();
                        },
                      )
                    : null,
                border: OutlineInputBorder(
                  borderRadius: BorderRadius.circular(12),
                ),
                contentPadding: const EdgeInsets.symmetric(horizontal: 12),
              ),
              onChanged: (_) {
                _loadClients();
              },
            ),
          ),
          Expanded(
            child: _loading
                ? const Center(child: CircularProgressIndicator())
                : _clients.isEmpty
                    ? _buildEmptyState()
                    : ListView.separated(
                        itemCount: _clients.length,
                        separatorBuilder: (_, __) => const Divider(height: 1),
                        itemBuilder: (context, index) {
                          final client = _clients[index];
                          return _buildClientTile(client);
                        },
                      ),
          ),
        ],
      ),
      floatingActionButton: FloatingActionButton.extended(
        onPressed: () async {
          final added = await Navigator.of(context).push<bool>(
            MaterialPageRoute(builder: (_) => const ClientFormScreen()),
          );
          if (added == true) await _loadClients();
        },
        icon: const Icon(Icons.person_add_alt_1),
        label: const Text('नया जातक'),
      ),
    );
  }

  Widget _buildEmptyState() {
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(32),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(Icons.person_search_outlined, size: 64, color: Colors.grey.shade400),
            const SizedBox(height: 16),
            Text(
              _searchController.text.isNotEmpty
                  ? 'कोई जातक नहीं मिला'
                  : (_showArchived ? 'कोई संग्रहीत जातक नहीं है' : 'अभी तक कोई जातक दर्ज नहीं है'),
              style: const TextStyle(fontSize: 16, fontWeight: FontWeight.bold),
            ),
            const SizedBox(height: 8),
            const Text(
              'नीचे दिए गए बटन से नया जातक जोड़ें।',
              style: TextStyle(color: Colors.black54),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildClientTile(Client client) {
    final initial = client.name.isNotEmpty ? client.name[0] : 'ज';
    return ListTile(
      leading: CircleAvatar(
        backgroundColor: const Color(0xFF8A6D3B).withAlpha(35),
        foregroundColor: const Color(0xFF8A6D3B),
        child: Text(initial, style: const TextStyle(fontWeight: FontWeight.bold)),
      ),
      title: Text(client.name, style: const TextStyle(fontWeight: FontWeight.w600)),
      subtitle: Text(
        '${client.placeName} · जन्म: ${client.dob} ${client.tob}'
        '${client.fatherName != null ? ' · आत्मज: ${client.fatherName}' : ''}',
        maxLines: 1,
        overflow: TextOverflow.ellipsis,
      ),
      trailing: const Icon(Icons.chevron_right, color: Colors.black45),
      onTap: () async {
        await Navigator.of(context).push(
          MaterialPageRoute(
            builder: (_) => ClientDetailScreen(clientId: client.id!),
          ),
        );
        await _loadClients();
      },
    );
  }
}
