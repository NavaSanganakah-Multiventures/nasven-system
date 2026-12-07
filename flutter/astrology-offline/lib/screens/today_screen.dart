// "आज" डैशबोर्ड — ऐप खोलते ही दिन की योजना: बैठकें, बकाया, दक्षिणा, जन्मदिन।
// गणना का नियम lib/data/today_summary.dart में, टाइलें lib/widgets/today_tiles.dart में।

import 'dart:async';

import 'package:flutter/material.dart';

import '../data/client.dart';
import '../data/client_repository.dart';
import '../data/consultation.dart';
import '../data/consultation_client_repository.dart';
import '../data/reminder.dart';
import '../data/today_summary.dart';
import '../notifications/reminder_sync.dart';
import '../theme/app_theme.dart';
import '../theme/design_tokens.dart';
import '../widgets/today_rows.dart';
import '../widgets/today_tiles.dart';
import 'chart_screen.dart';
import 'client_detail_screen.dart';
import 'client_form_screen.dart';
import 'reminders_screen.dart';

const List<String> _weekdays = <String>[
  'सोमवार', 'मंगलवार', 'बुधवार', 'गुरुवार', 'शुक्रवार', 'शनिवार', 'रविवार',
];
const List<String> _months = <String>[
  'जनवरी', 'फ़रवरी', 'मार्च', 'अप्रैल', 'मई', 'जून',
  'जुलाई', 'अगस्त', 'सितंबर', 'अक्टूबर', 'नवंबर', 'दिसंबर',
];

class TodayScreen extends StatefulWidget {
  const TodayScreen({super.key, this.active = true});

  /// Shell बताता है कि यह टैब दिख रहा है या नहीं (LiveGochar वाला ढर्रा) —
  /// टैब पर लौटने पर सार ताज़ा होता है, पुरानी सूची नहीं दिखती।
  final bool active;

  @override
  State<TodayScreen> createState() => _TodayScreenState();
}

class _TodayScreenState extends State<TodayScreen> {
  final ClientRepository _clients = ClientRepository();
  final ConsultationClientRepository _crm = ConsultationClientRepository();

  TodaySummary? _summary;
  bool _loading = true;
  String? _error;

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void didUpdateWidget(covariant TodayScreen oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.active && !oldWidget.active) _load(showSpinner: false);
  }

  Future<void> _load({bool showSpinner = true}) async {
    if (showSpinner && mounted) setState(() => _loading = true);
    try {
      final DateTime now = DateTime.now();
      final List<Client> all = <Client>[
        ...await _clients.getClients(),
        ...await _clients.getClients(showArchived: true),
      ];
      final List<Consultation> monthConsultations =
          await _crm.getConsultationsBetween(
        TodaySummary.dateKey(DateTime(now.year, now.month, 1)),
        TodaySummary.dateKey(now),
      );
      final List<Reminder> openReminders = await _crm.getReminders();
      final TodaySummary summary = TodaySummary.build(
        today: now,
        clients: all,
        consultations: monthConsultations,
        openReminders: openReminders,
      );
      if (!mounted) return;
      setState(() {
        _summary = summary;
        _error = null;
      });
    } catch (_) {
      if (mounted) setState(() => _error = 'आज का सार लोड नहीं हो पाया।');
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _openChart(Client? client) async {
    if (client == null) return;
    await Navigator.of(context).push(
      MaterialPageRoute<void>(builder: (_) => ChartScreen(client: client)),
    );
    await _load(showSpinner: false);
  }

  Future<void> _openDetail(int? clientId) async {
    if (clientId == null) return;
    await Navigator.of(context).push(
      MaterialPageRoute<void>(
        builder: (_) => ClientDetailScreen(clientId: clientId),
      ),
    );
    await _load(showSpinner: false);
  }

  Future<void> _markDone(Reminder reminder) async {
    if (reminder.id == null) return;
    await _crm.setReminderDone(reminder.id!, true);
    unawaited(ReminderSync().run());
    await _load(showSpinner: false);
  }

  @override
  Widget build(BuildContext context) {
    final TodaySummary? s = _summary;
    final DateTime day = s?.date ?? DateTime.now();
    final String dateLine =
        '${_weekdays[day.weekday - 1]} · ${day.day} ${_months[day.month - 1]} ${day.year}';
    final String? countLine = s == null
        ? null
        : 'आज ${s.todayConsultations.length} बैठक · ${s.dueReminders.length} बकाया';

    return Scaffold(
      body: RefreshIndicator(
        onRefresh: () => _load(showSpinner: false),
        child: ListView(
          physics: const AlwaysScrollableScrollPhysics(),
          padding: EdgeInsets.zero,
          children: <Widget>[
            HeroHeader(
              title: 'आज',
              subtitle: countLine == null ? dateLine : '$dateLine\n$countLine',
              trailing: IconButton(
                tooltip: 'ताज़ा करें',
                icon: const Icon(Icons.refresh, color: Colors.white),
                onPressed: () => _load(showSpinner: false),
              ),
            ),
            const SizedBox(height: AppSpace.md),
            if (_loading && s == null)
              const Padding(
                padding: EdgeInsets.only(top: AppSpace.xxl),
                child: Center(child: CircularProgressIndicator()),
              )
            else if (_error != null && s == null)
              _errorCard()
            else if (s != null)
              _content(s),
          ],
        ),
      ),
    );
  }

  Widget _errorCard() {
    return Padding(
      padding: AppSpace.screen,
      child: Card(
        child: Padding(
          padding: AppSpace.card,
          child: Column(
            children: <Widget>[
              Text(_error!, style: AppType.text.bodyMedium),
              const SizedBox(height: AppSpace.sm),
              FilledButton.icon(
                onPressed: () => _load(),
                icon: const Icon(Icons.refresh),
                label: const Text('पुनः प्रयास करें'),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Widget _content(TodaySummary s) {
    return Padding(
      padding: const EdgeInsets.fromLTRB(AppSpace.md, 0, AppSpace.md, AppSpace.xxl),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: <Widget>[
          TodayStatsRow(summary: s),
          TodaySection(
            title: 'आज की बैठक',
            emptyText:
                s.todayConsultations.isEmpty ? 'आज कोई बैठक नहीं है।' : null,
            children: <Widget>[
              for (final Consultation c in s.todayConsultations)
                TodayConsultationTile(
                  summary: s,
                  consultation: c,
                  onTap: () => _openChart(s.clientsById[c.clientId]),
                ),
            ],
          ),
          TodaySection(
            title: 'बकाया स्मरण',
            emptyText: s.dueReminders.isEmpty
                ? 'कुछ भी बकाया नहीं — सब शांत है।'
                : null,
            children: <Widget>[
              for (final Reminder r in s.dueReminders)
                TodayReminderTile(
                  summary: s,
                  reminder: r,
                  isDue: true,
                  onTap: () => _openDetail(r.clientId),
                  onToggleDone: () => _markDone(r),
                ),
            ],
          ),
          TodaySection(
            title: 'आगामी जन्मदिन (7 दिन)',
            emptyText: s.upcomingBirthdays.isEmpty
                ? 'अगले 7 दिनों में कोई जन्मदिन नहीं।'
                : null,
            children: <Widget>[
              for (final UpcomingBirthday b in s.upcomingBirthdays)
                TodayBirthdayTile(
                  birthday: b,
                  onTap: () => _openChart(s.clientsById[b.clientId]),
                ),
            ],
          ),
          TodaySection(
            title: 'अगले 7 दिनों के स्मरण',
            emptyText: s.upcomingReminders.isEmpty
                ? 'अगले 7 दिनों में कोई स्मरण नहीं।'
                : null,
            children: <Widget>[
              for (final Reminder r in s.upcomingReminders)
                TodayReminderTile(
                  summary: s,
                  reminder: r,
                  isDue: false,
                  onTap: () => _openDetail(r.clientId),
                  onToggleDone: null,
                ),
            ],
          ),
          const SizedBox(height: AppSpace.xl),
          _quickActions(),
        ],
      ),
    );
  }

  Widget _quickActions() {
    return Row(
      children: <Widget>[
        Expanded(
          child: OutlinedButton.icon(
            onPressed: () async {
              await Navigator.of(context).push(
                MaterialPageRoute<void>(
                    builder: (_) => const RemindersScreen()),
              );
              await _load(showSpinner: false);
            },
            icon: const Icon(Icons.notifications_active_outlined),
            label: const Text('सभी स्मरण'),
          ),
        ),
        const SizedBox(width: AppSpace.sm),
        Expanded(
          child: FilledButton.icon(
            onPressed: () async {
              final Client? saved = await Navigator.of(context).push<Client>(
                MaterialPageRoute<Client>(
                    builder: (_) => const ClientFormScreen()),
              );
              if (saved != null) await _openChart(saved);
            },
            icon: const Icon(Icons.person_add_alt_1),
            label: const Text('नया जातक'),
          ),
        ),
      ],
    );
  }
}
