import React, { useState } from "react";
import {
  Button,
  Space,
  Toast,
  Typography,
  DatePicker,
  InputNumber,
} from "@douyinfe/semi-ui";
import { IconCopy } from "@douyinfe/semi-icons";
import dayjs from "dayjs";

const { Text } = Typography;

const CalculateDate: React.FC = () => {
  const [startDate, setStartDate] = useState<string>("");
  const [daysOffset, setDaysOffset] = useState<number>(0);
  const [resultDate, setResultDate] = useState<string>("");

  const addDaysUTC = (dateStr: string, days: number) => {
    if (!dateStr) return "";
    return dayjs(dateStr).add(days, "day").format("YYYY-MM-DD");
  };

  const handleCalculate = () => {
    if (!startDate) {
      Toast.warning("请选择起始日期");
      return;
    }
    const res = addDaysUTC(startDate, Math.floor(daysOffset));
    setResultDate(res);
    Toast.success("计算完成");
  };

  const handleSetToday = () => {
    setStartDate(dayjs().format("YYYY-MM-DD"));
  };

  const handleQuick = (offset: number) => {
    if (!startDate) {
      Toast.warning("请先选择起始日期或点击 今天");
      return;
    }
    setDaysOffset(offset);
    const res = dayjs(startDate).add(offset, "day").format("YYYY-MM-DD");
    setResultDate(res);
    Toast.success(`已计算 ${offset} 天后的日期`);
  };

  const copyResult = async () => {
    if (!resultDate) {
      Toast.info("无结果可复制");
      return;
    }
    try {
      await navigator.clipboard.writeText(resultDate);
      Toast.success("已复制到剪贴板");
    } catch (err) {
      Toast.error("复制失败");
    }
  };

  return (
    <div className="">
      <h3>按天偏移计算日期</h3>

      <Space align="center" className="flex flex-col gap2">
        <div className="flex flex-col w100% gap-2">
          <Space>
            <Button onClick={() => handleQuick(100)}>100 天</Button>
            <Button onClick={() => handleQuick(520)}>520 天</Button>
            <Button onClick={() => handleQuick(1314)}>1314 天</Button>
            <Button onClick={() => handleQuick(10000)}>10000 天</Button>
          </Space>
        </div>
        <div className="flex w100% items-center">
          <div>起始日期：</div>
          <DatePicker
            value={startDate || undefined}
            onChange={(v: any) => {
              const str =
                v && typeof v.format === "function"
                  ? v.format("YYYY-MM-DD")
                  : v
                  ? dayjs(v).format("YYYY-MM-DD")
                  : "";
              setStartDate(str || "");
            }}
            placeholder="选择日期"
          />
        </div>

        <div className="flex w100% items-center">
          <div>偏移天数：</div>
          <InputNumber
            value={daysOffset}
            onChange={(v: any) => setDaysOffset(Number(v || 0))}
            placeholder="天数"
            style={{ width: 120 }}
          />
        </div>
        <div className="flex gap-2 w100%">
          <Button theme="solid" type="primary" onClick={handleCalculate}>
            计算
          </Button>

          <Button onClick={handleSetToday}>今天</Button>
        </div>
      </Space>

      {resultDate && (
        <div className="mt4">
          <div className="flex items-center justify-between gap-2">
            <Text strong>结果日期：{resultDate}</Text>
            <Button icon={<IconCopy />} onClick={copyResult} />
          </div>
        </div>
      )}

      {!resultDate && (
        <div className="mt4 color-#666">请输入起始日期并点击计算以查看结果</div>
      )}
    </div>
  );
};

export default CalculateDate;
