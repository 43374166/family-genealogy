import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../core/theme/app_colors.dart';
import '../../core/theme/app_theme.dart';
import '../../core/widgets/app_page_header.dart';
import '../../services/api_models.dart';
import '../../services/app_session.dart';

class BillingPage extends StatefulWidget {
  const BillingPage({super.key});

  @override
  State<BillingPage> createState() => _BillingPageState();
}

class _BillingPageState extends State<BillingPage> {
  ApiBillingOverview? _overview;
  bool _loading = true;
  String? _error;
  String _payingPlan = '';
  String _manualInstructions = '';

  static const _ranks = {'free': 0, 'plus': 1, 'pro': 2};

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => _load());
  }

  Future<void> _load() async {
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final session = SessionScope.of(context);
      final overview = await session.billingOverview();
      if (!mounted) return;
      setState(() => _overview = overview);
    } catch (error) {
      if (!mounted) return;
      setState(() => _error = '$error');
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _checkout(ApiBillingPlan plan) async {
    final session = SessionScope.of(context);
    if (!session.isOwner) {
      _toast('只有族长可以购买或续费家族会员');
      return;
    }
    if (_overview?.mockPayment == true) {
      final confirmed = await showDialog<bool>(
        context: context,
        builder: (context) => AlertDialog(
          title: const Text('确认模拟支付'),
          content: Text('模拟支付不会真实扣款，但会立即开通「${plan.name}」权益。'),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(context, false),
              child: const Text('取消'),
            ),
            FilledButton(
              onPressed: () => Navigator.pop(context, true),
              child: Text('支付 ${_money(plan.priceCents, plan.currency)}'),
            ),
          ],
        ),
      );
      if (confirmed != true) return;
    }

    setState(() => _payingPlan = plan.code);
    try {
      final result = await session.createBillingCheckout(plan.code);
      if (result.checkoutUrl.isNotEmpty) {
        final uri = Uri.tryParse(result.checkoutUrl);
        if (uri == null ||
            !await launchUrl(uri, mode: LaunchMode.externalApplication)) {
          throw Exception('无法打开支付页面');
        }
        return;
      }
      if (result.status == 'paid') {
        _toast('${plan.name}已开通');
        await _load();
      } else {
        setState(() {
          _manualInstructions = result.instructions.isEmpty
              ? '订单已创建，等待确认到账。'
              : result.instructions;
        });
        await _load();
      }
    } catch (error) {
      _toast('$error');
    } finally {
      if (mounted) setState(() => _payingPlan = '');
    }
  }

  void _toast(String message) {
    if (!mounted) return;
    ScaffoldMessenger.of(
      context,
    ).showSnackBar(SnackBar(content: Text(message)));
  }

  @override
  Widget build(BuildContext context) {
    final session = SessionScope.of(context);
    return Scaffold(
      backgroundColor: AppColors.background,
      body: SafeArea(
        bottom: false,
        child: Column(
          children: [
            AppPageHeader(
              title: '家族会员',
              subtitle: '一个家族购买一次，全家共享权益',
              actions: [
                HeaderIconButton(
                  icon: Icons.refresh_rounded,
                  onTap: _loading ? () {} : _load,
                ),
              ],
            ),
            Expanded(
              child: _loading && _overview == null
                  ? const Center(child: CircularProgressIndicator())
                  : _error != null && _overview == null
                  ? _ErrorView(message: _error!, onRetry: _load)
                  : RefreshIndicator(
                      onRefresh: _load,
                      child: ListView(
                        padding: EdgeInsets.fromLTRB(
                          18,
                          8,
                          18,
                          MediaQuery.paddingOf(context).bottom + 28,
                        ),
                        children: [
                          if (_overview != null)
                            _CurrentPlanCard(
                              session: session,
                              overview: _overview!,
                            ),
                          if (_overview?.mockPayment == true) ...[
                            const SizedBox(height: 12),
                            const _NoticeCard(
                              icon: Icons.science_outlined,
                              text: '当前为模拟支付环境，不会真实扣款；购买后会实际更新本家族权益。',
                            ),
                          ],
                          if (_manualInstructions.isNotEmpty) ...[
                            const SizedBox(height: 12),
                            _NoticeCard(
                              icon: Icons.receipt_long_outlined,
                              text: _manualInstructions,
                            ),
                          ],
                          const SizedBox(height: 18),
                          Text('选择套餐', style: AppTheme.serif(fontSize: 20)),
                          const SizedBox(height: 10),
                          for (final plan
                              in _overview?.plans ?? const <ApiBillingPlan>[])
                            Padding(
                              padding: const EdgeInsets.only(bottom: 12),
                              child: _PlanCard(
                                plan: plan,
                                currentRank: _ranks[_overview?.plan.code] ?? 0,
                                overview: _overview!,
                                isOwner: session.isOwner,
                                paying: _payingPlan == plan.code,
                                anyPaying: _payingPlan.isNotEmpty,
                                onTap: () => _checkout(plan),
                              ),
                            ),
                          if (_overview != null) ...[
                            const SizedBox(height: 8),
                            Text('当前用量', style: AppTheme.serif(fontSize: 20)),
                            const SizedBox(height: 10),
                            _UsageCard(overview: _overview!),
                            const SizedBox(height: 18),
                            Text('最近订单', style: AppTheme.serif(fontSize: 20)),
                            const SizedBox(height: 10),
                            if (_overview!.orders.isEmpty)
                              const _EmptyOrders()
                            else
                              for (final order in _overview!.orders)
                                Padding(
                                  padding: const EdgeInsets.only(bottom: 8),
                                  child: _OrderCard(
                                    order: order,
                                    planName:
                                        _overview!.plans
                                            .where(
                                              (plan) =>
                                                  plan.code == order.planCode,
                                            )
                                            .map((plan) => plan.name)
                                            .firstOrNull ??
                                        order.planCode,
                                  ),
                                ),
                          ],
                        ],
                      ),
                    ),
            ),
          ],
        ),
      ),
    );
  }
}

class _CurrentPlanCard extends StatelessWidget {
  const _CurrentPlanCard({required this.session, required this.overview});

  final AppSession session;
  final ApiBillingOverview overview;

  @override
  Widget build(BuildContext context) {
    final expiry = overview.subscription.expiresAt;
    return Container(
      padding: const EdgeInsets.all(20),
      decoration: BoxDecoration(
        gradient: const LinearGradient(
          begin: Alignment.topLeft,
          end: Alignment.bottomRight,
          colors: [Color(0xFFF8F2E4), Color(0xFFE6EFEA)],
        ),
        borderRadius: BorderRadius.circular(20),
        border: Border.all(color: AppColors.primary.withValues(alpha: 0.12)),
      ),
      child: Row(
        children: [
          Container(
            width: 62,
            height: 62,
            alignment: Alignment.center,
            decoration: BoxDecoration(
              color: Colors.white.withValues(alpha: 0.72),
              borderRadius: BorderRadius.circular(18),
              border: Border.all(
                color: AppColors.primary.withValues(alpha: 0.28),
              ),
            ),
            child: Text(
              (session.family?.surname.isNotEmpty ?? false)
                  ? session.family!.surname.characters.first
                  : '家',
              style: AppTheme.serif(fontSize: 28, color: AppColors.primary),
            ),
          ),
          const SizedBox(width: 14),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text(
                  '当前家族套餐',
                  style: TextStyle(fontSize: 10.5, color: AppColors.inkMuted),
                ),
                const SizedBox(height: 4),
                Text(overview.plan.name, style: AppTheme.serif(fontSize: 23)),
                const SizedBox(height: 5),
                Text(
                  expiry == null
                      ? '永久基础权益'
                      : '有效期至 ${expiry.year}.${expiry.month.toString().padLeft(2, '0')}.${expiry.day.toString().padLeft(2, '0')}',
                  style: const TextStyle(
                    fontSize: 11,
                    color: AppColors.inkMuted,
                  ),
                ),
              ],
            ),
          ),
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 5),
            decoration: BoxDecoration(
              color: Colors.white.withValues(alpha: 0.72),
              borderRadius: BorderRadius.circular(999),
            ),
            child: Text(
              overview.mockPayment
                  ? '模拟支付'
                  : overview.manualPayment
                  ? '人工确认'
                  : overview.realPaymentReady
                  ? '真实支付'
                  : '未开放',
              style: const TextStyle(fontSize: 9.5, color: AppColors.inkSoft),
            ),
          ),
        ],
      ),
    );
  }
}

class _PlanCard extends StatelessWidget {
  const _PlanCard({
    required this.plan,
    required this.currentRank,
    required this.overview,
    required this.isOwner,
    required this.paying,
    required this.anyPaying,
    required this.onTap,
  });

  final ApiBillingPlan plan;
  final int currentRank;
  final ApiBillingOverview overview;
  final bool isOwner;
  final bool paying;
  final bool anyPaying;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final rank = _BillingPageState._ranks[plan.code] ?? 0;
    final current = overview.plan.code == plan.code;
    final included = rank < currentRank;
    final canBuy = plan.code != 'free' && !included && isOwner;
    final color = plan.recommended ? AppColors.primary : AppColors.ink;
    return Container(
      padding: const EdgeInsets.all(17),
      decoration: BoxDecoration(
        color: current ? const Color(0xFFF2F8F5) : Colors.white,
        borderRadius: BorderRadius.circular(17),
        border: Border.all(
          color: plan.recommended
              ? AppColors.primary.withValues(alpha: 0.30)
              : AppColors.line,
          width: plan.recommended ? 1.2 : 0.8,
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Text(
                plan.name,
                style: AppTheme.serif(fontSize: 20, color: color),
              ),
              if (plan.recommended) ...[
                const SizedBox(width: 7),
                Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 7,
                    vertical: 3,
                  ),
                  decoration: BoxDecoration(
                    color: AppColors.primary,
                    borderRadius: BorderRadius.circular(99),
                  ),
                  child: const Text(
                    '推荐',
                    style: TextStyle(color: Colors.white, fontSize: 8.5),
                  ),
                ),
              ],
              const Spacer(),
              Text(
                plan.priceCents == 0
                    ? '免费'
                    : '${_money(plan.priceCents, plan.currency)}/年',
                style: TextStyle(
                  fontSize: 14,
                  fontWeight: FontWeight.w700,
                  color: color,
                ),
              ),
            ],
          ),
          const SizedBox(height: 4),
          Text(
            plan.tagline,
            style: const TextStyle(fontSize: 10.5, color: AppColors.inkMuted),
          ),
          const SizedBox(height: 13),
          Row(
            children: [
              _Limit(label: '人物', value: '${plan.peopleLimit}'),
              _Limit(label: '账号', value: '${plan.memberLimit}'),
              _Limit(label: '存储', value: '${plan.storageGb} GB'),
            ],
          ),
          const SizedBox(height: 13),
          for (final feature in plan.features)
            Padding(
              padding: const EdgeInsets.only(bottom: 6),
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Padding(
                    padding: EdgeInsets.only(top: 2),
                    child: Icon(
                      Icons.check_circle_rounded,
                      size: 13,
                      color: AppColors.primary,
                    ),
                  ),
                  const SizedBox(width: 6),
                  Expanded(
                    child: Text(
                      feature,
                      style: const TextStyle(
                        fontSize: 10.5,
                        height: 1.45,
                        color: AppColors.inkSoft,
                      ),
                    ),
                  ),
                ],
              ),
            ),
          const SizedBox(height: 8),
          SizedBox(
            width: double.infinity,
            height: 42,
            child: plan.code == 'free'
                ? OutlinedButton(
                    onPressed: null,
                    child: Text(current ? '当前套餐' : '基础权益'),
                  )
                : FilledButton(
                    onPressed:
                        !canBuy || overview.provider == 'disabled' || anyPaying
                        ? null
                        : onTap,
                    style: FilledButton.styleFrom(
                      backgroundColor: plan.recommended
                          ? AppColors.primary
                          : AppColors.ink,
                    ),
                    child: paying
                        ? const SizedBox(
                            width: 18,
                            height: 18,
                            child: CircularProgressIndicator(
                              strokeWidth: 2,
                              color: Colors.white,
                            ),
                          )
                        : Text(
                            included
                                ? '当前更高套餐已包含'
                                : current
                                ? '续费一年'
                                : !isOwner
                                ? '仅族长可购买'
                                : overview.provider == 'disabled'
                                ? '支付暂未开放'
                                : overview.mockPayment
                                ? '模拟支付 ${_money(plan.priceCents, plan.currency)}'
                                : '购买 ${_money(plan.priceCents, plan.currency)}',
                          ),
                  ),
          ),
        ],
      ),
    );
  }
}

class _Limit extends StatelessWidget {
  const _Limit({required this.label, required this.value});
  final String label;
  final String value;

  @override
  Widget build(BuildContext context) {
    return Expanded(
      child: Column(
        children: [
          Text(
            value,
            style: const TextStyle(
              fontSize: 13,
              fontWeight: FontWeight.w600,
              color: AppColors.ink,
            ),
          ),
          const SizedBox(height: 2),
          Text(
            label,
            style: const TextStyle(fontSize: 9, color: AppColors.inkMuted),
          ),
        ],
      ),
    );
  }
}

class _UsageCard extends StatelessWidget {
  const _UsageCard({required this.overview});
  final ApiBillingOverview overview;

  @override
  Widget build(BuildContext context) {
    final usage = overview.usage;
    final plan = overview.plan;
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(17),
        border: Border.all(color: AppColors.line),
      ),
      child: Column(
        children: [
          _UsageBar(
            label: '人物档案',
            value: '${usage.people} / ${plan.peopleLimit}',
            ratio:
                usage.people / (plan.peopleLimit == 0 ? 1 : plan.peopleLimit),
          ),
          const SizedBox(height: 14),
          _UsageBar(
            label: '家族成员',
            value: '${usage.members} / ${plan.memberLimit}',
            ratio:
                usage.members / (plan.memberLimit == 0 ? 1 : plan.memberLimit),
          ),
          const SizedBox(height: 14),
          _UsageBar(
            label: '影像存储',
            value: '${_bytes(usage.storageBytes)} / ${plan.storageGb} GB',
            ratio: usage.storageBytes / (plan.storageGb * 1024 * 1024 * 1024),
          ),
          const SizedBox(height: 12),
          Row(
            children: [
              const Text(
                '家支数量',
                style: TextStyle(fontSize: 10.5, color: AppColors.inkMuted),
              ),
              const Spacer(),
              Text(
                '${usage.branches}',
                style: const TextStyle(
                  fontSize: 12,
                  fontWeight: FontWeight.w600,
                  color: AppColors.ink,
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class _UsageBar extends StatelessWidget {
  const _UsageBar({
    required this.label,
    required this.value,
    required this.ratio,
  });

  final String label;
  final String value;
  final double ratio;

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        Row(
          children: [
            Text(
              label,
              style: const TextStyle(fontSize: 10.5, color: AppColors.inkMuted),
            ),
            const Spacer(),
            Text(
              value,
              style: const TextStyle(fontSize: 10.5, color: AppColors.inkSoft),
            ),
          ],
        ),
        const SizedBox(height: 6),
        ClipRRect(
          borderRadius: BorderRadius.circular(99),
          child: LinearProgressIndicator(
            value: ratio.clamp(0.0, 1.0),
            minHeight: 6,
            backgroundColor: const Color(0xFFE9EFEC),
            valueColor: const AlwaysStoppedAnimation(AppColors.primary),
          ),
        ),
      ],
    );
  }
}

class _OrderCard extends StatelessWidget {
  const _OrderCard({required this.order, required this.planName});
  final ApiBillingOrder order;
  final String planName;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(13),
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(13),
        border: Border.all(color: AppColors.line),
      ),
      child: Row(
        children: [
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 7, vertical: 4),
            decoration: BoxDecoration(
              color: order.status == 'paid'
                  ? const Color(0xFFE3F1EB)
                  : const Color(0xFFF4EAD8),
              borderRadius: BorderRadius.circular(99),
            ),
            child: Text(
              order.statusLabel,
              style: TextStyle(
                fontSize: 9,
                color: order.status == 'paid'
                    ? const Color(0xFF2E6559)
                    : const Color(0xFF82643A),
              ),
            ),
          ),
          const SizedBox(width: 10),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  planName,
                  style: const TextStyle(
                    fontSize: 11.5,
                    fontWeight: FontWeight.w600,
                    color: AppColors.ink,
                  ),
                ),
                const SizedBox(height: 2),
                Text(
                  '${_money(order.amountCents, order.currency)} · ${_date(order.paidAt ?? order.createdAt)}',
                  style: const TextStyle(
                    fontSize: 9.5,
                    color: AppColors.inkMuted,
                  ),
                ),
              ],
            ),
          ),
          Text(
            order.id.length > 8 ? order.id.substring(0, 8) : order.id,
            style: const TextStyle(fontSize: 9, color: AppColors.inkMuted),
          ),
        ],
      ),
    );
  }
}

class _NoticeCard extends StatelessWidget {
  const _NoticeCard({required this.icon, required this.text});
  final IconData icon;
  final String text;

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(13),
      decoration: BoxDecoration(
        color: const Color(0xFFF8F0DF),
        borderRadius: BorderRadius.circular(13),
        border: Border.all(color: const Color(0xFFE9DCC2)),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(icon, size: 17, color: const Color(0xFF8A6A3D)),
          const SizedBox(width: 8),
          Expanded(
            child: Text(
              text,
              style: const TextStyle(
                fontSize: 10.5,
                height: 1.5,
                color: Color(0xFF72562E),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _EmptyOrders extends StatelessWidget {
  const _EmptyOrders();

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(vertical: 28),
      alignment: Alignment.center,
      decoration: BoxDecoration(
        color: Colors.white,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: AppColors.line),
      ),
      child: const Text(
        '暂无订单',
        style: TextStyle(fontSize: 11, color: AppColors.inkMuted),
      ),
    );
  }
}

class _ErrorView extends StatelessWidget {
  const _ErrorView({required this.message, required this.onRetry});
  final String message;
  final VoidCallback onRetry;

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(28),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Icon(
              Icons.cloud_off_rounded,
              size: 40,
              color: AppColors.inkMuted,
            ),
            const SizedBox(height: 12),
            Text(
              message,
              textAlign: TextAlign.center,
              style: const TextStyle(fontSize: 12, color: AppColors.inkMuted),
            ),
            const SizedBox(height: 12),
            OutlinedButton(onPressed: onRetry, child: const Text('重试')),
          ],
        ),
      ),
    );
  }
}

String _money(int cents, String currency) {
  final symbol = currency == 'CNY' ? '¥' : '$currency ';
  final amount = cents / 100;
  return '$symbol${amount == amount.roundToDouble() ? amount.toInt() : amount.toStringAsFixed(2)}';
}

String _bytes(int bytes) {
  if (bytes <= 0) return '0 MB';
  if (bytes >= 1024 * 1024 * 1024) {
    return '${(bytes / (1024 * 1024 * 1024)).toStringAsFixed(1)} GB';
  }
  return '${(bytes / (1024 * 1024)).ceil()} MB';
}

String _date(DateTime value) {
  final local = value.toLocal();
  return '${local.year}.${local.month.toString().padLeft(2, '0')}.${local.day.toString().padLeft(2, '0')}';
}
