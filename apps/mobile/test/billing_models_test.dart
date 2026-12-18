import 'package:family_tree/services/api_models.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  test('billing overview parses family plan, usage and mock order', () {
    final overview = ApiBillingOverview.fromJson({
      'plan': {
        'code': 'plus',
        'name': '家谱会员',
        'tagline': '适合大多数家族长期使用',
        'priceCents': 19900,
        'currency': 'CNY',
        'billingMonths': 12,
        'peopleLimit': 1000,
        'memberLimit': 100,
        'storageGB': 20,
        'features': ['分支管理员', '高清导出'],
        'recommended': true,
      },
      'subscription': {
        'planCode': 'plus',
        'status': 'active',
        'startedAt': '2026-12-11T00:00:00Z',
        'expiresAt': '2027-12-11T00:00:00Z',
      },
      'plans': [],
      'usage': {
        'people': 27,
        'members': 3,
        'branches': 2,
        'storageBytes': 1048576,
      },
      'orders': [
        {
          'id': 'order-12345678',
          'planCode': 'plus',
          'amountCents': 19900,
          'currency': 'CNY',
          'provider': 'mock',
          'status': 'paid',
          'createdAt': '2026-12-11T00:00:00Z',
          'paidAt': '2026-12-11T00:00:01Z',
        },
      ],
      'entitlements': {
        'peopleLimit': 1000,
        'memberLimit': 100,
        'storageBytes': 21474836480,
        'branchAdmin': true,
        'bookDesign': true,
        'treeExport': true,
        'relationNetwork': true,
        'customDesign': false,
        'migrationService': false,
        'prioritySupport': true,
      },
      'provider': 'mock',
      'mockPayment': true,
      'realPaymentReady': false,
      'manualPayment': false,
    });

    expect(overview.plan.name, '家谱会员');
    expect(overview.plan.peopleLimit, 1000);
    expect(overview.usage.people, 27);
    expect(overview.mockPayment, isTrue);
    expect(overview.orders.single.statusLabel, '已支付');
    expect(overview.subscription.expiresAt?.year, 2027);
    expect(overview.entitlements.bookDesign, isTrue);
    expect(overview.entitlements.relationNetwork, isTrue);
    expect(overview.entitlements.treeExport, isTrue);
  });

  test('me parses shared family billing access', () {
    final me = ApiMe.fromJson({
      'user': {
        'id': 'u1',
        'displayName': '张力',
        'loginName': 'zhangli',
        'status': 'active',
      },
      'membership': {
        'id': 'm1',
        'role': 'owner',
        'status': 'active',
        'personId': 'p1',
      },
      'family': {
        'id': 'f1',
        'name': '张氏家族',
        'surname': '张',
        'motto': '',
        'region': '',
        'description': '',
        'status': 'active',
        'memberCount': 12,
        'branchCount': 2,
        'version': 1,
      },
      'families': [],
      'billing': {
        'plan': {'code': 'plus', 'name': '家谱会员'},
        'subscription': {'planCode': 'plus', 'status': 'active'},
        'entitlements': {
          'peopleLimit': 1000,
          'memberLimit': 100,
          'storageBytes': 21474836480,
          'branchAdmin': true,
          'bookDesign': true,
          'treeExport': true,
          'relationNetwork': true,
          'customDesign': false,
          'migrationService': false,
          'prioritySupport': true,
        },
      },
    });

    expect(me.billing?.plan.name, '家谱会员');
    expect(me.billing?.entitlements.bookDesign, isTrue);
    expect(me.billing?.entitlements.relationNetwork, isTrue);
  });
}
