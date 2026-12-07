// Client list — the screen the astrologer lives in.

import 'dart:async';
import 'package:flutter/material.dart';
import '../data/client.dart';
import '../data/client_repository.dart';
import '../theme/app_theme.dart';
import '../theme/design_tokens.dart';
import '../widgets/entrance.dart';
import '../widgets/theme_toggle_button.dart';
import 'chart_screen.dart';
import 'client_detail_screen.dart';
import 'client_form_screen.dart';
import 'setup_screen.dart';

class ClientsScreen extends StatefulWidget {
  const ClientsScreen({super.key});

  @override
  State<ClientsScreen> createState() => _ClientsScreenState();
}

class _ClientsScreenState extends State<ClientsScreen> {
  final ClientRepository _repository = ClientRepository();
  final TextEditingController _searchController = TextEditingController();

  List<Client> _clients = <Client>[];
  bool _loading = true;
  bool _showArchived = false;
  ClientSort _sort = ClientSort.recent;
  Timer? _debounce;

  @override
  void initState() {
    super.initState();
    _loadClients();
  }

  @override
  void dispose() {
    _debounce?.cancel();
    _searchController.dispose();
    super.dispose();
  }

  Future<void> _loadClients({bool showSpinner = true}) async {
    if (showSpinner) setState(() => _loading = true);
    try {
      final List<Client> list = await _repository.getClients(
        search: _searchController.text,
        showArchived: _showArchived,
        sort: _sort,
      );
      if (mounted) setState(() => _clients = list);
    } finally {
      if (showSpinner && mounted) setState(() => _loading = false);
    }
  }

  void _onSearchChanged(String _) {
    _debounce?.cancel();
    _debounce = Timer(const Duration(milliseconds: 250), () {
      if (mounted) _loadClients(showSpinner: false);
    });
  }

  /// Birth times are stored as 'HH:MM:SS'; an older row may carry a shorter
  /// value, and slicing it blindly used to blank the whole list.
  static String _shortTime(String tob) {
    final List<String> parts = tob.split(':');
    if (parts.length < 2) return tob;
    return '${parts[0].padLeft(2, '0')}:${parts[1].padLeft(2, '0')}';
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      body: RefreshIndicator(
        onRefresh: () => _loadClients(showSpinner: false),
        child: CustomScrollView(
          physics: const AlwaysScrollableScrollPhysics(),
          slivers: <Widget>[
            SliverToBoxAdapter(child: _header()),
            SliverToBoxAdapter(child: _searchField()),
            if (_loading)
              const SliverFillRemaining(
                hasScrollBody: false,
                child: Center(child: CircularProgressIndicator()),
              )
            else if (_clients.isEmpty)
              SliverFillRemaining(hasScrollBody: false, child: _emptyState())
            else
              SliverPadding(
                padding:
                    const EdgeInsets.fromLTRB(AppSpace.md, 0, AppSpace.md, 100),
                sliver: SliverList.separated(
                  itemCount: _clients.length,
                  separatorBuilder: (_, __) =>
                      const SizedBox(height: AppSpace.xs),
                  itemBuilder: (context, index) => StaggerIn(
                    index: index,
                    child: _clientCard(_clients[index]),
                  ),
                ),
              ),
          ],
        ),
      ),
      floatingActionButton: FloatingActionButton.extended(
        onPressed: () async {
          final Client? saved = await Navigator.of(context).push<Client>(
            MaterialPageRoute(builder: (_) => const ClientFormScreen()),
          );
          if (saved == null) return;
          await _loadClients();
          if (!context.mounted || saved.id == null) return;
          // Save once, see the kundli immediately.
          await Navigator.of(context).push(
            MaterialPageRoute(builder: (_) => ChartScreen(client: saved)),
          );
          await _loadClients(showSpinner: false);
        },
        icon: const Icon(Icons.person_add_alt_1),
        label: const Text('नई कुण्डली'),
      ),
    );
  }

  Widget _header() {
    return HeroHeader(
      title: _showArchived ? 'संग्रहीत जातक' : 'NASVEN ज्योतिष',
      subtitle: _loading
          ? 'लोड हो रहा है…'
          : (_showArchived
              ? '${_clients.length} संग्रहीत जातक'
              : '${_clients.length} जातक · सब आपके फ़ोन में'),
      trailing: Row(
        mainAxisSize: MainAxisSize.min,
        children: <Widget>[
          PopupMenuButton<ClientSort>(
            tooltip: 'क्रम बदलें',
            icon: const Icon(Icons.sort, color: Colors.white),
            initialValue: _sort,
            onSelected: (ClientSort value) {
              setState(() => _sort = value);
              _loadClients();
            },
            itemBuilder: (BuildContext context) =>
                const <PopupMenuEntry<ClientSort>>[
              PopupMenuItem<ClientSort>(
                value: ClientSort.recent,
                child: Text('हाल में देखे गए'),
              ),
              PopupMenuItem<ClientSort>(
                value: ClientSort.name,
                child: Text('नाम (A–Z)'),
              ),
              PopupMenuItem<ClientSort>(
                value: ClientSort.dob,
                child: Text('जन्म तिथि'),
              ),
            ],
          ),
          IconButton(
            tooltip: _showArchived ? 'सक्रिय जातक' : 'संग्रहीत जातक',
            icon: Icon(
              _showArchived ? Icons.people_outline : Icons.archive_outlined,
              color: Colors.white,
            ),
            onPressed: () {
              setState(() => _showArchived = !_showArchived);
              _loadClients();
            },
          ),
          const ThemeToggleButton(onHero: true),
          IconButton(
            tooltip: 'ज्योतिषी प्रोफ़ाइल',
            icon:
                const Icon(Icons.account_circle_outlined, color: Colors.white),
            onPressed: () async {
              await Navigator.of(context).push(
                MaterialPageRoute(builder: (_) => const SetupScreen()),
              );
              await _loadClients(showSpinner: false);
            },
          ),
        ],
      ),
    );
  }

  Widget _searchField() {
    return Padding(
      padding: const EdgeInsets.fromLTRB(
          AppSpace.md, AppSpace.md, AppSpace.md, AppSpace.sm),
      child: TextField(
        controller: _searchController,
        textInputAction: TextInputAction.search,
        decoration: InputDecoration(
          hintText: 'नाम, स्थान या पिता के नाम से खोजें',
          prefixIcon: const Icon(Icons.search),
          suffixIcon: _searchController.text.isEmpty
              ? null
              : IconButton(
                  tooltip: 'साफ़ करें',
                  icon: const Icon(Icons.close),
                  onPressed: () {
                    _searchController.clear();
                    _loadClients(showSpinner: false);
                    setState(() {});
                  },
                ),
        ),
        onChanged: (String value) {
          setState(() {});
          _onSearchChanged(value);
        },
      ),
    );
  }

  Widget _emptyState() {
    final ColorScheme colors = Theme.of(context).colorScheme;
    final bool searching = _searchController.text.isNotEmpty;
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(AppSpace.xxl),
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: <Widget>[
            Container(
              padding: const EdgeInsets.all(AppSpace.lg),
              decoration: BoxDecoration(
                color: colors.primary.withValues(alpha: 0.08),
                shape: BoxShape.circle,
              ),
              child: Icon(
                searching ? Icons.search_off : Icons.person_add_alt_1_outlined,
                size: 40,
                color: colors.primary,
              ),
            ),
            const SizedBox(height: AppSpace.md),
            Text(
              searching
                  ? 'कोई जातक नहीं मिला'
                  : (_showArchived
                      ? 'कोई संग्रहीत जातक नहीं'
                      : 'पहला जातक जोड़ें'),
              style: AppType.text.titleMedium,
              textAlign: TextAlign.center,
            ),
            const SizedBox(height: AppSpace.xxs),
            Text(
              searching
                  ? 'नाम की वर्तनी बदलकर देखें या खोज साफ़ करें।'
                  : 'जन्म विवरण भरने पर कुण्डली, दशा और पंचांग अपने आप बन जाएँगे।',
              textAlign: TextAlign.center,
              style: AppType.text.bodySmall
                  ?.copyWith(color: colors.onSurfaceVariant),
            ),
          ],
        ),
      ),
    );
  }

  Widget _clientCard(Client client) {
    final ColorScheme colors = Theme.of(context).colorScheme;
    final String initial =
        client.name.isNotEmpty ? client.name.characters.first : 'ज';
    final String? father = client.fatherName;

    return Card(
      child: InkWell(
        borderRadius: AppRadius.card,
        // One tap opens the kundli — the thing an astrologer opens most.
        onTap: () async {
          await Navigator.of(context).push(
            MaterialPageRoute(builder: (_) => ChartScreen(client: client)),
          );
          await _loadClients(showSpinner: false);
        },
        child: Padding(
          padding: const EdgeInsets.all(AppSpace.md),
          child: Row(
            children: <Widget>[
              Hero(
                tag: 'jatak-avatar-list-${client.id ?? client.name}',
                child: Container(
                width: AppSize.avatar,
                height: AppSize.avatar,
                alignment: Alignment.center,
                decoration: BoxDecoration(
                  color: colors.primary.withValues(alpha: 0.10),
                  shape: BoxShape.circle,
                  border:
                      Border.all(color: colors.primary.withValues(alpha: 0.25)),
                ),
                child: Text(initial,
                    style: AppType.text.titleMedium
                        ?.copyWith(color: colors.primary)),
              ),
              ),
              const SizedBox(width: AppSpace.sm),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: <Widget>[
                    Text(client.name,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: AppType.text.titleSmall),
                    const SizedBox(height: 2),
                    Text(
                      '${client.placeName} · ${client.dob} · ${_shortTime(client.tob)}',
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: AppType.text.bodySmall
                          ?.copyWith(color: colors.onSurfaceVariant),
                    ),
                    if (father != null && father.isNotEmpty) ...<Widget>[
                      const SizedBox(height: 2),
                      Text(
                        'आत्मज: $father',
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: AppType.text.labelSmall
                            ?.copyWith(color: colors.onSurfaceVariant),
                      ),
                    ],
                  ],
                ),
              ),
              IconButton(
                tooltip: 'जातक विवरण',
                icon: Icon(Icons.info_outline, color: colors.onSurfaceVariant),
                onPressed: () async {
                  await Navigator.of(context).push(
                    MaterialPageRoute(
                      builder: (_) => ClientDetailScreen(clientId: client.id!),
                    ),
                  );
                  await _loadClients(showSpinner: false);
                },
              ),
            ],
          ),
        ),
      ),
    );
  }
}
