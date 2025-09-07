import OpenAI from 'openai';

const openai = new OpenAI({
    apiKey: process.env.THIRD_PARTY_API_KEY,
    baseURL: process.env.THIRD_PARTY_BASE_URL,
});

export default async function handler(req, res) {
    // 设置CORS头部
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    
    if (req.method === 'OPTIONS') {
        res.status(200).end();
        return;
    }
    
    if (req.method !== 'POST') {
        return res.status(405).json({ error: 'Method not allowed' });
    }

    try {
        const { image, prompt } = req.body;
        
        if (!image || !prompt) {
            return res.status(400).json({ error: '缺少必要参数' });
        }

        // 调用第三方兼容服务
        const response = await openai.chat.completions.create({
            model: "gpt-4o",
            messages: [
                {
                    role: "user",
                    content: [
                        {
                            type: "text",
                            text: prompt + "\n\n请严格按照JSON格式返回，包含explanation和annotations两个字段。"
                        },
                        {
                            type: "image_url",
                            image_url: {
                                url: image
                            }
                        }
                    ]
                }
            ],
            response_format: { type: "json_object" },
            max_tokens: 2000,
            temperature: 0.7,
        });

        const aiResponse = response.choices[0].message.content;
        
        try {
            // 尝试解析JSON响应
            const parsedResponse = JSON.parse(aiResponse);
            
            // 验证响应格式
            if (!parsedResponse.explanation) {
                throw new Error('响应缺少explanation字段');
            }
            
            // 确保annotations是数组
            if (!parsedResponse.annotations) {
                parsedResponse.annotations = [];
            }
            
            return res.status(200).json(parsedResponse);
            
        } catch (parseError) {
            // 如果JSON解析失败，尝试提取内容
            console.log('JSON解析失败，原始响应:', aiResponse);
            
            // 简单的后备处理：将整个响应作为explanation
            return res.status(200).json({
                explanation: aiResponse,
                annotations: []
            });
        }
        
    } catch (error) {
        console.error('API调用失败:', error);
        
        return res.status(500).json({ 
            error: '服务器错误: ' + error.message 
        });
    }
}