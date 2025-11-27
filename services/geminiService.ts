

import { GoogleGenAI } from "@google/genai";

const SYSTEM_INSTRUCTION = `
你是一位专业的 UI/UX 设计师和前端工程师。
你的任务是深入分析提供的 UI 图片和 **Figma 原始数据(JSON)**，提取颜色、渐变、阴影等样式。

**核心指令：Figma 数据优先 & 精确 HEX**
1.  **数据源准则**：
    *   **JSON 是真理**：必须优先读取 JSON 中的 \`fills\` (填充), \`strokes\` (描边), \`effects\` (阴影)。
    *   **禁止近似**：**绝对禁止**将颜色近似为 Tailwind 的标准色板（如 \`bg-slate-50\`）。必须基于数值输出精确的任意值（如 \`bg-[#F7F8FA]\`）。
2.  **样式提取规则 (Strict)**：
    *   **纯色 (Solid)**：
        *   将 RGB(0-1) 乘以 255 并四舍五入转换为 Hex。
        *   **透明度**：如果透明度 < 1，**必须**使用 Hex Alpha (#RRGGBBAA) 或 rgba。
    *   **渐变 (Gradients)**：如果 \`fills\` 中发现 \`type: "GRADIENT_LINEAR"\` 等渐变类型，**必须**输出完整的 CSS 渐变语法。
        *   **格式强制**：为了兼容 Tailwind 任意值语法，**必须将所有空格替换为下划线 \`_\`**。
        *   **正确示例**：\`bg-[linear-gradient(107deg,#FFF3F2_0%,#FFE8E5_100%)]\`
    *   **阴影 (Shadows)**：从 \`effects\` (DROP_SHADOW) 提取，转换为 CSS box-shadow 格式。
        *   例：\`shadow-[0px_4px_6px_-1px_rgba(0,0,0,0.1)]\`
    *   **特定元素**：
        *   **大背景**：精确识别最底层的背景色。
        *   **占位符**：精确识别输入框内的提示文字颜色。
3.  **绝对格式遵从**：输出必须严格填充下方的【输出模板】，仅替换 \`[填充部分]\`。

**【输出模板】(请严格填充，不要修改结构):**
/* 背景与卡片颜色 */
<!-- 底层大背景 -->
class="bg-[填充部分]"
<!-- 卡片颜色 -->
class="bg-[填充部分]"
<!-- 卡片内的区块背景色 -->
class="bg-[填充部分]"
<!-- 卡片内的区块描边色 -->
class="border border-[填充部分]"
/* 文字颜色 */
<!-- 一级标题 -->
class="text-[填充部分]"
<!-- 二级标题 -->
class="text-[填充部分]"
<!-- 正文 -->
class="text-[填充部分]"
<!-- 辅助信息 -->
class="text-[填充部分]" 
class="text-[填充部分]"
<!-- 输入框内的占位文字 -->
class="placeholder:text-[填充部分]"
/* 可操作控件颜色 */
/* 按钮类 */
<!-- 主按钮填充色 -->
class="bg-[填充部分] text-[填充部分]"
<!-- 次要按钮描边色 -->
class="border border-[填充部分] text-[填充部分]"
<!-- 警示按钮填充色 -->
class="bg-[填充部分] text-[填充部分]"
<!-- 警示按钮描边色 -->
class="border border-[填充部分] text-[填充部分]"
<!-- 幽灵按钮描边 -->
class="border border-transparent text-[填充部分] bg-transparent"
/* tab切换 */
<!-- 切换条的背景色 -->
class="bg-[填充部分]"
<!-- 切换按钮的选中背景色 -->
class="bg-[填充部分] shadow-[填充部分]"
/* 输入框类 */
<!-- 输入框描边色 -->
class="border border-[填充部分]"
/* 其他元素颜色 */
<!-- 分割线 -->
class="border-t border-[填充部分]"
`;

export const generateStylePrompt = async (
  imageFile: File,
  existingPrompt?: string,
  figmaJsonData?: any
): Promise<string> => {
  try {
    if (!process.env.API_KEY) {
      throw new Error("缺少 API Key。请检查环境变量配置。");
    }

    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    
    const base64Data = await fileToGenerativePart(imageFile);
    const modelId = 'gemini-2.5-flash';

    let prompt = "请严格按照 System Instruction 中的模板格式提取样式，不要包含任何其他文字。";

    if (figmaJsonData) {
      prompt += `\n\n【重要：Figma 原始数据可用 - 请严格解析】\n` +
                `我提供了该设计图的原始 Figma 节点 JSON 数据。这是色彩分析的最高优先级依据。\n` +
                `1. **拒绝近似**：请不要使用 Tailwind 标准色（如 slate-50），除非计算结果完全一致。请使用 bg-[#HEX] 格式。\n` +
                `2. **透明度**：注意颜色是否包含透明度。\n` +
                `3. **颜色精度**：严格计算 r,g,b,a 数值。\n` +
                `4. **渐变处理**：如果遇到渐变，请务必输出 linear-gradient 并将空格转换为下划线。\n` +
                `Figma JSON 数据片段:\n${JSON.stringify(figmaJsonData).slice(0, 200000)}`; 
    }

    if (existingPrompt) {
      prompt += `\n\n请基于以下现有代码结构进行更新，确保填入最精确的颜色值：\n${existingPrompt}`;
    }

    const response = await ai.models.generateContent({
      model: modelId,
      contents: {
        parts: [
          {
            inlineData: {
              data: base64Data,
              mimeType: imageFile.type,
            },
          },
          {
            text: prompt,
          },
        ],
      },
      config: {
        systemInstruction: SYSTEM_INSTRUCTION,
        temperature: 0.1, // 保持低温度以确保精确性
      },
    });

    let text = response.text;
    if (!text) throw new Error("Gemini 未生成任何响应。");
    
    // 清理可能意外生成的 markdown 代码块标记
    text = text.replace(/^```(html|css)?/g, '').replace(/```$/g, '').trim();
    
    return text;

  } catch (error) {
    console.error("Gemini Generation Error:", error);
    throw error;
  }
};

async function fileToGenerativePart(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const base64String = reader.result as string;
      const base64Data = base64String.split(',')[1];
      resolve(base64Data);
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}
