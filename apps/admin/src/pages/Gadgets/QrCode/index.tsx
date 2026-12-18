import React, { useState, useRef, useEffect } from "react";
import { Button, Input, Space, Toast } from "@douyinfe/semi-ui";
import QRCode from "qrcode";
import { IconDownload, IconGridStroked } from "@douyinfe/semi-icons";

const QRCodeGenerator: React.FC = () => {
  const [text, setText] = useState("");
  const [isGenerating, setIsGenerating] = useState<boolean>(false);
  const [isGenerated, setIsGenerated] = useState<boolean>(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  // 修复点1：使用 useEffect 监听 canvasRef 变化
  useEffect(() => {
    if (canvasRef.current && text) {
      // renderQRCode();
    }
  }, [canvasRef.current]); // 确保 canvas 节点已挂载

  const generateQRCode = async () => {
    if (!text.trim()) {
      Toast.warning("请输入要转换的文字或URL");
      return;
    }

    setIsGenerating(true);
    try {
      await renderQRCode(); // 修复点2：确保渲染完成
      setIsGenerated(true);
    } catch (err) {
      Toast.error("生成二维码失败");
      console.error(err);
    } finally {
      setIsGenerating(false);
    }
  };

  // 修复点3：提取渲染逻辑为独立函数
  const renderQRCode = async () => {
    if (!canvasRef.current) return;

    await QRCode.toCanvas(canvasRef.current, text, {
      width: 200,
      margin: 2,
      color: {
        dark: "#000000ff",
        light: "#ffffffff",
      },
    });
  };

  const downloadQRCode = () => {
    if (!canvasRef.current) {
      Toast.warning("请先生成二维码");
      return;
    }

    const link = document.createElement("a");
    link.href = canvasRef.current.toDataURL("image/png");
    link.download = `qrcode-${Date.now()}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="flex flex-col items-center p-6 max-w-md mx-auto">
      <h1 className="text-2xl font-semibold mb-6 flex items-center">
        <IconGridStroked className="mr-2" />
        文字转二维码
      </h1>

      <Space vertical className="w-full" spacing={16}>
        <Input
          value={text}
          onChange={(value) => {
            setText(value);
            setIsGenerated(false);
            if (canvasRef.current) {
              canvasRef.current.getContext("2d")?.clearRect(0, 0, 200, 200);
            }
          }}
          placeholder="输入文字、链接或任何内容"
          showClear
          className="w-full"
        />

        <Button
          theme="solid"
          type="primary"
          onClick={generateQRCode}
          loading={isGenerating}
          className="w-full"
        >
          生成二维码
        </Button>

        <div className="flex flex-col items-center">
          {/* 修复点4：始终渲染 canvas 但初始状态为空 */}
          <canvas
            ref={canvasRef}
            width={200}
            height={200}
            className="mb-4 border border-gray-200 rounded"
          />

          {isGenerated && (
            <div className="mt-2 flex space-x-3">
              <Button
                icon={<IconDownload />}
                onClick={downloadQRCode}
                disabled={isGenerating}
              >
                下载二维码
              </Button>

              <Button
                onClick={() => {
                  setText("");
                  setIsGenerated(false);
                  if (canvasRef.current) {
                    canvasRef.current
                      .getContext("2d")
                      ?.clearRect(0, 0, 200, 200);
                  }
                }}
              >
                清空
              </Button>
            </div>
          )}
        </div>
      </Space>
    </div>
  );
};

export default QRCodeGenerator;
