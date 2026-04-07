module.exports = async (req, res) => {
  if (req.method !== 'POST') {
    return res.status(405).json({ error: '只支持 POST 请求' });
  }

  try {
    const { mbti, constellation, birthdate } = req.body;

    if (!mbti || !constellation || !birthdate) {
      return res.status(400).json({ error: '缺少必要的参数：mbti, constellation, birthdate' });
    }

    const apiKey = process.env.API_KEY;
    if (!apiKey) {
      return res.status(500).json({ error: '服务器未配置 API_KEY 环境变量' });
    }

    const birthDateObj = new Date(birthdate);
    const birthFormatted = `${birthDateObj.getFullYear()}年${String(birthDateObj.getMonth() + 1).padStart(2, '0')}月${String(birthDateObj.getDate()).padStart(2, '0')}日${String(birthDateObj.getHours()).padStart(2, '0')}时`;

    const prompt = `你是一位神秘塔罗师和星座专家。请根据以下信息，用富有诗意的语言生成一份"人生三合一"解读报告：

MBTI人格类型：${mbti}
星座：${constellation}
出生时间：${birthFormatted}

请生成以下五个维度的解读，每个维度150-200字，语言神秘而富有哲理：

1. 💫 性格天赋：描述这个人的人格特质、天赋优势和行为模式
2. 🌙 情感密码：描述这个人在亲密关系中的需求、表现和情感模式
3. 💰 财富流向：描述这个人的财运走向、财富观念和理财建议
4. 🏥 健康指南：描述这个人需要特别关注的健康领域和养生建议
5. 🎯 专属建议：给这个人的一句人生箴言或行动建议

请直接返回JSON格式，不要包含markdown代码块，格式如下：
{
  "personality": "性格天赋内容",
  "love": "情感密码内容",
  "wealth": "财富流向内容",
  "health": "健康指南内容",
  "advice": "专属建议内容"
}`;

    const modelEndpoint = process.env.MODEL_ENDPOINT || 'https://api.siliconflow.cn/v1/chat/completions';
    const modelName = process.env.MODEL_NAME || 'Qwen/Qwen2.5-7B-Instruct';

    const response = await fetch(modelEndpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model: modelName,
        messages: [
          {
            role: 'system',
            content: '你是一位神秘塔罗师和星座专家，善于用富有诗意的语言解读人生。'
          },
          {
            role: 'user',
            content: prompt
          }
        ],
        temperature: 0.8,
        max_tokens: 2000
      })
    });

    if (!response.ok) {
      const errorData = await response.text();
      console.error('AI API Error:', response.status, errorData);
      return res.status(500).json({ error: `AI 服务返回错误: ${response.status}` });
    }

    const data = await response.json();
    const content = data.choices?.[0]?.message?.content;

    if (!content) {
      return res.status(500).json({ error: 'AI 服务未返回有效内容' });
    }

    let result;
    try {
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        result = JSON.parse(jsonMatch[0]);
      } else {
        result = JSON.parse(content);
      }
    } catch (parseError) {
      console.error('JSON Parse Error:', parseError, 'Content:', content);
      return res.status(500).json({ error: 'AI 返回内容格式错误' });
    }

    const emojis = ['🌟', '🔮', '✨', '💫', '⭐', '🌙', '🎭', '🦋'];
    const emoji = emojis[(mbti.charCodeAt(2) + constellation.charCodeAt(1)) % emojis.length];

    return res.status(200).json({
      emoji,
      mbti,
      constellation,
      birth: birthFormatted,
      ...result
    });

  } catch (error) {
    console.error('Server Error:', error);
    return res.status(500).json({ error: '服务器内部错误' });
  }
};