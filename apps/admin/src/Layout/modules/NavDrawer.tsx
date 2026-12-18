import { useEffect, useMemo, useState } from 'react';
import { Button, Nav, SideSheet } from '@douyinfe/semi-ui';
import { IconHome, IconSemiLogo } from '@douyinfe/semi-icons';
import { useNavigate } from 'react-router-dom';
import { useI18n } from '@/utils/i18n';
import { HOME_KEY, HOME_URL } from '../menuUtils';
import { useUserMenu } from '../useUserMenu';

interface Props {
  visible: boolean;
  onClose: () => void;
}

export default function NavDrawer({ visible, onClose }: Props) {
  const navigate = useNavigate();
  const { t } = useI18n();
  const { data, currentKey, ancestorKeys } = useUserMenu();
  const [openKeys, setOpenKeys] = useState<string[]>([]);
  const title = import.meta.env.VITE_APP_TITLE || '家族族谱运营中台';

  useEffect(() => {
    if (ancestorKeys.length) {
      setOpenKeys((keys) => Array.from(new Set([...keys, ...ancestorKeys])));
    }
  }, [ancestorKeys]);

  const displayItems = useMemo(
    () => [
      {
        itemKey: HOME_KEY,
        text: t('layout.home'),
        icon: <IconHome />,
        url: HOME_URL,
      },
      ...data.items,
    ],
    [data.items, t],
  );

  const handleClick = (itemKey: string) => {
    const item = displayItems.find((entry) => entry.itemKey === itemKey);
    if (!item?.url) return;
    navigate(item.url);
    onClose();
  };

  return (
    <SideSheet
      title={title}
      visible={visible}
      placement="left"
      onCancel={onClose}
      width={300}
      style={{ zIndex: 1001 }}
      closeOnEsc
    >
      <Nav
        selectedKeys={[currentKey]}
        openKeys={openKeys}
        onOpenChange={({ openKeys: nextKeys }) =>
          setOpenKeys((nextKeys ?? []) as string[])
        }
        onClick={(item) => handleClick(String(item.itemKey))}
        items={displayItems}
        header={{
          logo: <IconSemiLogo style={{ fontSize: 24 }} />,
          text: '运营导航',
        }}
        footer={{
          style: {
            padding: '12px 0',
            borderTop: '1px solid var(--semi-color-border)',
          },
        }}
      />
      <Button
        theme="borderless"
        type="tertiary"
        block
        onClick={onClose}
        style={{ marginTop: 16 }}
      >
        {t('layout.closeMenu')}
      </Button>
    </SideSheet>
  );
}
