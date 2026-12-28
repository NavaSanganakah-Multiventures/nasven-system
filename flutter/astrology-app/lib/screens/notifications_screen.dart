import 'package:flutter/material.dart';

import '../api/notifications_api.dart';
import '../theme/app_theme.dart';

/// In-app notification feed: unread items highlighted, pull-to-refresh,
/// tap to mark read, and a 'सब पढ़ा हुआ मार्क करें' action in the app bar.
///
/// FCM push wakes the app later; this screen is the always-works surface
/// (pull-to-refresh re-fetches the server feed).
class NotificationsScreen extends StatefulWidget {
  const NotificationsScreen({super.key});

  @override
  State<NotificationsScreen> createState() => _NotificationsScreenState();
}

class _NotificationsScreenState extends State<NotificationsScreen> {
  List<AppNotification> _items = [];
  int _unread = 0;
  bool _loading = true;
  String? _error;

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final feed = await NotificationsApi.fetchFeed();
      if (!mounted) return;
      setState(() {
        _items = feed.items;
        _unread = feed.unread;
        _loading = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _error = e.toString();
        _loading = false;
      });
    }
  }

  Future<void> _markAllRead() async {
    try {
      await NotificationsApi.markAllRead();
      await _load();
    } catch (_) {
      // Non-critical — the next refresh re-syncs read state.
    }
  }

  Future<void> _openItem(AppNotification n) async {
    if (!n.read) {
      try {
        await NotificationsApi.markRead(n.id);
      } catch (_) {}
    }
    await _load();
  }

  String _formatAgo(DateTime t) {
    final diff = DateTime.now().difference(t);
    if (diff.inMinutes < 1) return 'अभी-अभी';
    if (diff.inHours < 1) return '${diff.inMinutes} मिनट पहले';
    if (diff.inDays < 1) return '${diff.inHours} घंटे पहले';
    if (diff.inDays < 30) return '${diff.inDays} दिन पहले';
    String two(int v) => v.toString().padLeft(2, '0');
    return '${two(t.day)}/${two(t.month)}/${t.year}';
  }

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('सूचनाएँ'),
        actions: [
          if (_unread > 0)
            TextButton.icon(
              onPressed: _markAllRead,
              icon: const Icon(Icons.done_all, size: 16),
              label: const Text('सभी पढ़ी हुई'),
            ),
          IconButton(
            tooltip: 'रीफ्रेश',
            icon: const Icon(Icons.refresh),
            onPressed: _load,
          ),
        ],
      ),
      body: _loading
          ? const Center(child: CircularProgressIndicator(strokeWidth: 2))
          : _error != null
              ? Center(
                  child: Padding(
                    padding: const EdgeInsets.all(24),
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        const Icon(Icons.cloud_off,
                            size: 48, color: AppColors.textMuted),
                        const SizedBox(height: 12),
                        Text('सूचनाएँ लोड नहीं हुईं\n$_error',
                            textAlign: TextAlign.center,
                            style: const TextStyle(
                                color: AppColors.textSecondary)),
                        const SizedBox(height: 16),
                        FilledButton.icon(
                          icon: const Icon(Icons.refresh, size: 18),
                          label: const Text('पुनः प्रयास'),
                          onPressed: _load,
                        ),
                      ],
                    ),
                  ),
                )
              : RefreshIndicator(
                  onRefresh: _load,
                  child: _items.isEmpty
                      ? ListView(children: const [
                          SizedBox(height: 120),
                          Icon(Icons.notifications_none,
                              size: 64, color: AppColors.textMuted),
                          SizedBox(height: 12),
                          Center(
                            child: Text('अभी कोई सूचना नहीं है',
                                style: TextStyle(
                                    color: AppColors.textSecondary)),
                          ),
                          SizedBox(height: 6),
                          Padding(
                            padding: EdgeInsets.symmetric(horizontal: 32),
                            child: Text(
                              'नई सूचना आते ही यहाँ दिखेगी।',
                              textAlign: TextAlign.center,
                              style: TextStyle(
                                  fontSize: 12, color: AppColors.textSecondary),
                            ),
                          ),
                        ])
                      : ListView.builder(
                          padding: const EdgeInsets.all(14),
                          itemCount: _items.length + (_unread > 0 ? 1 : 0),
                          itemBuilder: (context, i) {
                            if (i == 0 && _unread > 0) {
                              return Container(
                                margin: const EdgeInsets.only(bottom: 10),
                                padding: const EdgeInsets.symmetric(
                                    horizontal: 14, vertical: 10),
                                decoration: BoxDecoration(
                                  color: AppColors.amberTint,
                                  borderRadius: BorderRadius.circular(14),
                                  border: Border.all(
                                    color: AppColors.amber.withValues(alpha: 0.35),
                                  ),
                                ),
                                child: Row(
                                  children: [
                                    const Icon(Icons.notifications_outlined,
                                        size: 18, color: AppColors.amber),
                                    const SizedBox(width: 8),
                                    Expanded(
                                      child: Text(
                                        '$_unread अपठित सूचनाएँ — पढ़ने के लिए सूचना पर स्पर्श करें।',
                                        style: const TextStyle(
                                          fontSize: 12.5,
                                          fontWeight: FontWeight.w600,
                                          color: AppColors.textPrimary,
                                        ),
                                      ),
                                    ),
                                  ],
                                ),
                              );
                            }
                            final n = _items[_unread > 0 ? i - 1 : i];
                            return Padding(
                              padding: const EdgeInsets.only(bottom: 8),
                              child: _NotificationCard(
                                notification: n,
                                onTap: () => _openItem(n),
                                timeLabel: _formatAgo(n.createdAt),
                              ),
                            );
                          },
                        ),
                ),
    );
  }
}

class _NotificationCard extends StatelessWidget {
  const _NotificationCard({
    required this.notification,
    required this.onTap,
    required this.timeLabel,
  });

  final AppNotification notification;
  final VoidCallback onTap;
  final String timeLabel;

  @override
  Widget build(BuildContext context) {
    final n = notification;
    final unread = !n.read;
    return Material(
      color: unread ? AppColors.surfaceRaised : AppColors.surface,
      shape: RoundedRectangleBorder(
        borderRadius: BorderRadius.circular(16),
        side: BorderSide(
          color: unread ? AppColors.amberDeep : AppColors.border,
          width: unread ? 1.2 : 1,
        ),
      ),
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(16),
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 12),
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              CircleAvatar(
                radius: 18,
                backgroundColor:
                    unread ? AppColors.amber : AppColors.surfaceRaised,
                child: Icon(n.icon,
                    size: 18,
                    color: unread ? Colors.black : AppColors.textSecondary),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Expanded(
                          child: Text(
                            n.title,
                            style: TextStyle(
                              fontSize: 14,
                              fontWeight:
                                  unread ? FontWeight.w700 : FontWeight.w500,
                              color: AppColors.textPrimary,
                            ),
                          ),
                        ),
                        if (unread)
                          const SizedBox(width: 6),
                        if (unread)
                          const Icon(Icons.fiber_manual_record,
                              size: 10, color: AppColors.amber),
                      ],
                    ),
                    if (n.body.isNotEmpty) ...[
                      const SizedBox(height: 3),
                      Text(
                        n.body,
                        style: const TextStyle(
                            fontSize: 12.5, color: AppColors.textSecondary),
                      ),
                    ],
                    const SizedBox(height: 4),
                    Text(
                      timeLabel,
                      style: const TextStyle(
                          fontSize: 11, color: AppColors.textMuted),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
