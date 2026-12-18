// Layout/FooterBar.tsx
import React from "react";
import { Layout, Typography } from "@douyinfe/semi-ui";
const { Footer } = Layout;

const { Text } = Typography;
const FooterBar: React.FC = () => {
  return (
    <Footer
      style={{
        display: "flex",
        justifyContent: "space-between",
        height: "var(--semi-layout-footer-height)",
        padding: "20px",
        color: "var(--semi-color-text-2)",
        backgroundColor: "rgba(var(--semi-grey-0), 1)",
      }}
    >
      <span style={{ display: "flex", alignItems: "center" }}>
        <Text>家族族谱 · 运营管理平台</Text>
      </span>
      <span>
        <Text>数据与权限均由服务端校验</Text>
      </span>
    </Footer>
  );
};

export default FooterBar;
