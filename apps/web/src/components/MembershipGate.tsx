import { Button } from '@douyinfe/semi-ui';
import { IconCrownStroked, IconTickCircle } from '@douyinfe/semi-icons';
import { useNavigate } from 'react-router-dom';
import { useAppSelector } from '@/store/hooks';
import type { BillingEntitlements } from '@/types/api';
import './MembershipGate.scss';

const gateContent = {
  bookDesign: {
    eyebrow: 'PREMIUM FEATURE',
    title: '谱书设计是家谱会员专享',
    description: '3D 谱书书写、封面设计、排版、页内设计和高清导出都包含在家谱会员中。',
    benefits: ['真实 3D 谱书与固定版式', '封面、排版、页内统一设计', '高清 PNG / PDF 导出'],
  },
  branchAdmin: {
    eyebrow: 'PREMIUM FEATURE',
    title: '家支管理员是家谱会员专享',
    description: '升级后可以按家支委派管理员，让各房各支协作审核，不由族长独自处理全部事务。',
    benefits: ['按家支委派管理员', '管理员只处理授权家支', '多人协作审核'],
  },
  treeExport: {
    eyebrow: 'PREMIUM FEATURE',
    title: '高清族谱导出是家谱会员专享',
    description: '会员可以把完整族谱导出为高分辨率 PNG 或适合打印的 A3 PDF。',
    benefits: ['5 倍无损 PNG', 'A3 高清 PDF', '适合打印和装订'],
  },
  relationNetwork: {
    eyebrow: 'PREMIUM FEATURE',
    title: '人物关系网是家谱会员专享',
    description: '会员可以在世代长卷之外查看可拖拽的人物关系网，并导出高清关系图。',
    benefits: ['亲子与婚姻关系全景', '拖拽整理关系布局', '高清关系图导出'],
  },
  migrationService: {
    eyebrow: 'PREMIUM FEATURE',
    title: '家族数据迁移是宗族版权益',
    description: '已有旧谱或 Excel 数据时，宗族版提供导入预览和迁移协作。',
    benefits: ['旧谱数据导入', '导入前结构预览', '宗族版迁移支持'],
  },
  customDesign: {
    eyebrow: 'PREMIUM FEATURE',
    title: '定制设计是宗族版权益',
    description: '宗族版支持定制封面、谱书方案和宗族协作。',
    benefits: ['定制封面方案', '宗族协作', '优先人工支持'],
  },
} satisfies Record<
  Exclude<keyof BillingEntitlements, 'peopleLimit' | 'memberLimit' | 'storageBytes' | 'prioritySupport'>,
  { eyebrow: string; title: string; description: string; benefits: string[] }
>;

export function MembershipGate({
  feature,
}: {
  feature: keyof typeof gateContent;
}) {
  const navigate = useNavigate();
  const plan = useAppSelector((state) => state.auth.billing?.plan);
  const content = gateContent[feature];

  return (
    <section className="membership-gate app-page">
      <div className="membership-gate__seal">
        <IconCrownStroked />
      </div>
      <div className="membership-gate__copy">
        <span>{content.eyebrow}</span>
        <h1>{content.title}</h1>
        <p>{content.description}</p>
        <ul>
          {content.benefits.map((benefit) => (
            <li key={benefit}>
              <IconTickCircle />
              {benefit}
            </li>
          ))}
        </ul>
        <div className="membership-gate__actions">
          <Button
            theme="solid"
            type="primary"
            onClick={() => navigate(`/billing?feature=${feature}`)}
          >
            查看会员套餐
          </Button>
          <Button theme="borderless" onClick={() => navigate(-1)}>
            返回上一页
          </Button>
        </div>
        <small>
          当前家族：{plan?.name ?? '私藏版'}。族长开通后，全家人共享权益。
        </small>
      </div>
    </section>
  );
}
