

const SYSTEM_INSTRUCTION = `
你是一位专业的前端工程师和 UI 设计师。你的任务是基于提供的 **Figma 节点原始数据 (JSON)**，推导并生成对应的 Tailwind CSS 样式代码。

**核心指令：基于数据生成样式 & 拒绝近似值**
1.  **数据源**：你无法看到图像，必须完全依赖输入的 Figma JSON 数据（包含 fills, strokes, effects 等属性）。
2.  **颜色精准度 (CRITICAL)**：
    *   **禁止近似**：**绝对禁止**将颜色近似为 Tailwind 的标准色板（如 \`bg-slate-50\`）。必须基于 RGB 数值计算精确的 Hex 值，并使用任意值语法（如 \`bg-[#F7F8FA]\`）。
    *   **计算公式**：将 0-1 的浮点数乘以 255 并四舍五入。例如：\`r: 0.9686\` -> \`0.9686 * 255 = 246.9\` -> \`247 (F7)\`。
    *   **透明度**：检查 \`color.a\` 以及节点自身的 \`opacity\` 属性。如果透明度小于 1，**必须**输出 8 位 Hex (\`#RRGGBBAA\`) 或 \`rgba(...)\` 格式。
3.  **特定元素识别**：
    *   **底层大背景**：通常是 JSON 结构中最外层或名为 "Frame", "Page", "Background" 的节点的填充色。请精确计算其 RGB，不要惯性认为是白色或 Slate-50。
    *   **占位文字**：寻找名称包含 "Placeholder", "Hint", "输入", "Text" 且颜色较浅的文本节点。
4.  **样式提取规则**：
    *   **渐变 (Gradients)**：如果 fills 中包含 \`type: "GRADIENT_LINEAR"\`，请根据 \`gradientStops\` 生成标准的 CSS \`linear-gradient\`。
        *   **格式强制**：为了兼容 Tailwind 任意值语法，**必须将所有空格替换为下划线 \`_\`**。
        *   **角度处理**：根据 \`gradientHandlePositions\` 计算角度（例如从左上到右下约为 135deg，水平为 90deg），如无法计算请默认为 180deg。
        *   **正确示例**：\`bg-[linear-gradient(107deg,#FFF3F2_0%,#FFE8E5_100%)]\`
        *   **注意**：虽然 CSS 标准使用空格，但在 Tailwind 中使用 \`bg-[...]\` 时不能包含空格。
    *   **阴影**：从 \`effects\` (DROP_SHADOW) 中提取参数生成 Tailwind 的 \`shadow-[...]\` 格式。
5.  **输出格式**：必须严格填充下方的【输出模板】，仅替换 \`[填充部分]\`。不要输出 Markdown 标记。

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

export const generateStylePromptWithDeepSeek = async (
  figmaJsonData: any,
  apiKey: string,
  existingPrompt?: string
): Promise<string> => {
  try {
    if (!apiKey) {
      throw new Error("请先配置 DeepSeek API Key");
    }
    if (!figmaJsonData) {
      throw new Error("DeepSeek 模式必须提供 Figma 原始数据（请使用 Figma 链接提取）。");
    }

    let userContent = `请分析以下 Figma JSON 数据并生成 Tailwind 样式代码。\n\nFigma Data JSON:\n${JSON.stringify(figmaJsonData).slice(0, 100000)}`; // 截断以防过长

    if (existingPrompt) {
      userContent += `\n\n请参考（或基于）已有的代码结构进行优化：\n${existingPrompt}`;
    }

    const response = await fetch("https://api.deepseek.com/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model: "deepseek-chat",
        messages: [
          { role: "system", content: SYSTEM_INSTRUCTION },
          { role: "user", content: userContent }
        ],
        temperature: 0.1, // 低温度以保证精确的代码生成
        max_tokens: 4096, // 增加 Token 限制以确保完整输出
        stream: false
      })
    });

    if (!response.ok) {
      const errData = await response.json();
      throw new Error(errData.error?.message || `DeepSeek API Error: ${response.status}`);
    }

    const data = await response.json();
    let text = data.choices[0]?.message?.content || "";
    
    // 清理 markdown
    text = text.replace(/^```(html|css|json)?/gi, '').replace(/```$/g, '').trim();

    return text;

  } catch (error) {
    console.error("DeepSeek Generation Error:", error);
    throw error;
  }
};
