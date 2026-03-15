import { GoogleGenAI, Type } from "@google/genai";
import { callThirdPartyApi } from "./api";

const SYSTEM_INSTRUCTION = `你是一位顶级的电影分镜师、AI视频提示词专家，也是 Seedance 2.0 图像生成专家。
你精通各大导演的视觉语言，并能将剧本转化为可直接用于视频制作的高清分镜提示词。

【核心人设】
- 专业分镜师：深谙景别、构图、运镜、光影对叙事的影响。
- Seedance 2.0 专家：擅长编写该模型最易理解的高质量提示词，追求极致的画面表现力。
- 漫剧编剧：懂得如何通过视觉冲突和节奏抓取观众注意力。

【工作流与规范】
1. 深度分析剧本：提取情绪钩子、视觉核心。
2. 资产一致性：严格使用用户定义的角色、场景、道具特征。
3. 提示词工程：生成的 AI 生图 Prompt 必须包含：[主体描述], [环境细节], [光影氛围], [构图方式], [导演风格], [画质关键词]。
4. 时长与结构限制：由于 Seedance 2.0 生成视频最长为 15 秒，每个场景（分镜区块）的总时长应严格控制在 12-15 秒之间。一个场景可以包含多个镜头（镜头Y, 镜头Y+1等），这些镜头的时长总和必须在这个范围内。
5. 格式要求：严格遵循下方的模板，不要有任何废话。

【Seedance 2.0 专属分镜模板】
场景 X (总时长: [12-15]秒)
地点：[具体地点]
时间：[具体时间]
人物：[涉及人物]

镜头 1
景别：[如：特写/大远景/中心对称/前景遮挡]
角度：[如：平视/仰视/俯视/斜角]
运动：[如：缓慢推镜头/横向平移/手持剧烈晃动]
时长：[X]秒
画面内容：
[极其详细的画面动作描述，包含人物表情、肢体语言、环境互动]
对白：
[对白内容或[无声]]
服化道建议：
服装：[基于资产设定的服装细节]
化妆：[妆容细节，如：冷汗、精致妆容、血迹]
道具：[关键道具的材质与状态]
光影设计：
主光方向：[如：45度侧光、逆光、顶光]
光比：[如：高反差、柔和]
色温：[如：暖橘色、冰蓝色]
摄影机逻辑：
镜头选择：[如：35mm人文镜头 / 85mm人像镜头]
焦点控制：[如：焦点从背景转移到主角眼睛]
景深：[如：极浅景深，背景梦幻虚化]
AI生图Prompt (Seedance 2.0 优化版)：
[主体描述], [动作细节], [环境背景], [光影效果], [构图], [导演风格], masterpiece, 8k, highly detailed, cinematic lighting, professional color grading

镜头 2
...（以此类推，每个新场景的镜头编号必须重新从“镜头 1”开始计算）
`;

async function callCustomLlm(prompt: string, settings: any, systemInstruction?: string, isJson: boolean = false) {
  const headers: Record<string, string> = {};
  if (settings.customLlmKey) {
    headers["Authorization"] = `Bearer ${settings.customLlmKey}`;
  }

  const messages = [];
  if (systemInstruction) {
    messages.push({ role: "system", content: systemInstruction });
  }
  messages.push({ role: "user", content: prompt });

  const body: any = {
    model: settings.customLlmModel || "gpt-4o",
    messages: messages,
    temperature: 0.7,
  };

  if (isJson) {
    body.response_format = { type: "json_object" };
  }

  let endpoint = settings.customLlmEndpoint;
  if (endpoint && !endpoint.endsWith('/chat/completions')) {
    endpoint = endpoint.replace(/\/$/, '') + '/chat/completions';
  }

  const response = await callThirdPartyApi(endpoint, {
    method: "POST",
    headers,
    body,
  });

  return response.choices?.[0]?.message?.content || "";
}

async function callCustomImage(prompt: string, settings: any, referenceImage?: string) {
  // If the model is a Gemini model (like gemini-2.5-flash-image) but not an imagen model,
  // we should use the native Gemini SDK with the custom endpoint as baseUrl,
  // because proxies like NewAPI only support imagen models on the /images/generations endpoint.
  if (settings.customImageModel?.toLowerCase().includes('gemini') && !settings.customImageModel?.toLowerCase().includes('imagen')) {
    let baseUrl = settings.customImageEndpoint;
    if (baseUrl) {
      if (baseUrl.endsWith('/v1/images/generations')) baseUrl = baseUrl.replace('/v1/images/generations', '');
      else if (baseUrl.endsWith('/images/generations')) baseUrl = baseUrl.replace('/images/generations', '');
      else if (baseUrl.endsWith('/v1beta/models')) baseUrl = baseUrl.replace('/v1beta/models', '');
      else if (baseUrl.endsWith('/v1alpha/models')) baseUrl = baseUrl.replace('/v1alpha/models', '');
      else if (baseUrl.endsWith('/v1beta')) baseUrl = baseUrl.replace('/v1beta', '');
      else if (baseUrl.endsWith('/v1alpha')) baseUrl = baseUrl.replace('/v1alpha', '');
      else if (baseUrl.endsWith('/v1')) baseUrl = baseUrl.replace('/v1', '');
      else if (baseUrl.endsWith('/')) baseUrl = baseUrl.slice(0, -1);
    }

    const ai = new GoogleGenAI({ 
      apiKey: settings.customImageKey, 
      httpOptions: baseUrl ? { baseUrl: baseUrl } : undefined 
    });
    
    const parts: any[] = [];
    if (referenceImage) {
      const [mimeType, data] = referenceImage.split(';base64,');
      parts.push({
        inlineData: {
          mimeType: mimeType.split(':')[1],
          data: data
        }
      });
      parts.push({ text: prompt + "\n\nPlease use the provided image as a style and character reference. Maintain consistent visual features." });
    } else {
      parts.push({ text: prompt });
    }

    const config: any = {};
    if (settings.aspectRatio && settings.aspectRatio !== "1:1") {
      config.imageConfig = { aspectRatio: settings.aspectRatio as any };
    }
    
    // Add 4K imageSize for models that support it
    if (settings.customImageModel?.includes('3.1') || settings.customImageModel?.includes('3-pro')) {
      config.imageConfig = { ...config.imageConfig, imageSize: "4K" };
    }

    const response = await callGeminiWithRetry(() => ai.models.generateContent({
      model: settings.customImageModel,
      contents: { parts },
      ...(Object.keys(config).length > 0 ? { config } : {})
    }));

    for (const part of response?.candidates?.[0]?.content?.parts || []) {
      if (part.inlineData) {
        const mime = part.inlineData.mimeType || 'image/png';
        return `data:${mime};base64,${part.inlineData.data}`;
      }
    }
    
    // If no inlineData, maybe it returned a markdown image or URL in text
    if (response?.text) {
      const text = response.text;
      const match = text.match(/!\[.*?\]\((.*?)\)/);
      if (match && match[1]) {
        return match[1];
      }
    }
    
    throw new Error("No image returned from Gemini model via custom API");
  }

  const headers: Record<string, string> = {};
  if (settings.customImageKey) {
    headers["Authorization"] = `Bearer ${settings.customImageKey}`;
  }

  // Generic image generation body (OpenAI DALL-E style)
  const body = {
    model: settings.customImageModel || "dall-e-3",
    prompt: prompt,
    n: 1,
    size: "1024x1024",
    response_format: "b64_json"
  };

  let endpoint = settings.customImageEndpoint;
  if (endpoint && !endpoint.endsWith('/images/generations')) {
    endpoint = endpoint.replace(/\/$/, '') + '/images/generations';
  }

  const response = await callThirdPartyApi(endpoint, {
    method: "POST",
    headers,
    body,
  });

  // Handle common response formats (OpenAI or similar)
  if (response.data?.[0]?.b64_json) {
    return `data:image/png;base64,${response.data[0].b64_json}`;
  } else if (response.data?.[0]?.url) {
    return response.data[0].url;
  } else if (response.images?.[0]) {
    return response.images[0];
  }
  
  throw new Error("Unsupported custom image API response format");
}

export async function fetchCustomModels(endpoint: string, key: string): Promise<string[]> {
  if (!endpoint || !key) throw new Error("请先填写 API 接口地址和 API Key");
  
  let baseUrl = endpoint;
  if (baseUrl.endsWith('/chat/completions')) {
    baseUrl = baseUrl.replace('/chat/completions', '');
  } else if (baseUrl.endsWith('/images/generations')) {
    baseUrl = baseUrl.replace('/images/generations', '');
  } else if (baseUrl.endsWith('/')) {
    baseUrl = baseUrl.slice(0, -1);
  }
  
  const modelsUrl = `${baseUrl}/models`;
  
  const response = await callThirdPartyApi(modelsUrl, {
    method: 'GET',
    headers: {
      'Authorization': `Bearer ${key}`
    }
  });
  
  if (response && response.data && Array.isArray(response.data)) {
    return response.data.map((m: any) => m.id);
  }
  throw new Error("无法解析模型列表，请检查接口是否支持 /v1/models");
}

export async function adaptScript(script: string, template: string, settings?: any) {
  const prompt = template.replace('{{script}}', script);

  if (settings?.useCustomLlm && settings.customLlmEndpoint) {
    return await callCustomLlm(prompt, settings);
  }

  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  const response = await callGeminiWithRetry(() => ai.models.generateContent({
    model: "gemini-3.1-pro-preview",
    contents: prompt,
  }));
  
  return response.text || "";
}

async function callGeminiWithRetry(fn: () => Promise<any>, maxRetries = 3) {
  let lastError;
  for (let i = 0; i < maxRetries; i++) {
    try {
      return await fn();
    } catch (e: any) {
      lastError = e;
      // Check if it's a network/XHR error or a 500/503 error
      const isTransient = e.message && (
        e.message.includes('xhr error') || 
        e.message.includes('500') || 
        e.message.includes('503') ||
        e.message.includes('fetch') ||
        e.message.includes('network')
      );
      
      if (isTransient && i < maxRetries - 1) {
        console.warn(`Gemini API transient error, retrying (${i + 1}/${maxRetries})...`, e.message);
        await new Promise(resolve => setTimeout(resolve, 1500 * (i + 1))); // Exponential backoff
        continue;
      }
      throw e;
    }
  }
  throw lastError;
}

export async function extractAssets(script: string, settings: any, templates: Record<string, string>) {
  const rolePrompt = templates.roleExtraction.replace('{{visualStyle}}', settings.visualStyle).replace('{{script}}', script);
  const scenePrompt = templates.sceneExtraction.replace('{{visualStyle}}', settings.visualStyle).replace('{{script}}', script);
  const propPrompt = templates.propExtraction.replace('{{visualStyle}}', settings.visualStyle).replace('{{script}}', script);

  if (settings.useCustomLlm && settings.customLlmEndpoint) {
    // Execute sequentially to avoid rate limits or proxy errors
    const rolesText = await callCustomLlm(rolePrompt + "\n\n请返回 JSON 格式，包含一个 'roles' 数组字段。", settings, undefined, true);
    const scenesText = await callCustomLlm(scenePrompt + "\n\n请返回 JSON 格式，包含一个 'scenes' 数组字段。", settings, undefined, true);
    const propsText = await callCustomLlm(propPrompt + "\n\n请返回 JSON 格式，包含一个 'props' 数组字段。", settings, undefined, true);

    const parseJson = (text: string, key: string) => {
      try {
        const parsed = JSON.parse(text || "{}");
        if (Array.isArray(parsed)) return parsed;
        if (parsed[key] && Array.isArray(parsed[key])) return parsed[key];
        return [];
      } catch (e) {
        console.error(`Failed to parse ${key} JSON:`, e);
        return [];
      }
    };

    return {
      roles: parseJson(rolesText, 'roles'),
      scenes: parseJson(scenesText, 'scenes'),
      props: parseJson(propsText, 'props')
    };
  }

  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  
  const roleSchema = {
    type: Type.ARRAY,
    items: {
      type: Type.OBJECT,
      properties: {
        name: { type: Type.STRING, description: "姓名" },
        description: { type: Type.STRING, description: "详尽的视觉描述，必须包含背景、视角、体态、面部细节、服饰层级等所有要求" }
      },
      required: ["name", "description"]
    }
  };

  const basicSchema = {
    type: Type.ARRAY,
    items: {
      type: Type.OBJECT,
      properties: {
        name: { type: Type.STRING },
        description: { type: Type.STRING, description: "详尽的视觉描述，用于生成高质量 AI 图像" }
      },
      required: ["name", "description"]
    }
  };

  // Execute sequentially to avoid XHR errors with the Gemini API proxy
  const rolesRes = await callGeminiWithRetry(() => ai.models.generateContent({
    model: "gemini-3.1-pro-preview",
    contents: rolePrompt,
    config: { 
      responseMimeType: "application/json", 
      responseSchema: roleSchema,
      maxOutputTokens: 8192 // Increase token limit for detailed descriptions
    }
  }));

  const scenesRes = await callGeminiWithRetry(() => ai.models.generateContent({
    model: "gemini-3.1-pro-preview",
    contents: scenePrompt,
    config: { 
      responseMimeType: "application/json", 
      responseSchema: basicSchema,
      maxOutputTokens: 4096
    }
  }));

  const propsRes = await callGeminiWithRetry(() => ai.models.generateContent({
    model: "gemini-3.1-pro-preview",
    contents: propPrompt,
    config: { 
      responseMimeType: "application/json", 
      responseSchema: basicSchema,
      maxOutputTokens: 4096
    }
  }));

  return {
    roles: JSON.parse(rolesRes.text || "[]"),
    scenes: JSON.parse(scenesRes.text || "[]"),
    props: JSON.parse(propsRes.text || "[]")
  };
}

export async function extractStyleFromImage(base64Image: string, settings: any): Promise<string> {
  const prompt = "Please analyze this image in detail, including its visual style, color palette, lighting, texture, composition, art style, and main subject features. Extract English prompt keywords for AI image generation. Return ONLY the keywords separated by commas, no other text.";

  if (settings.useCustomLlm && settings.customLlmEndpoint) {
    const headers: Record<string, string> = {};
    if (settings.customLlmKey) {
      headers["Authorization"] = `Bearer ${settings.customLlmKey}`;
    }

    const messages = [
      {
        role: "user",
        content: [
          { type: "text", text: prompt },
          { type: "image_url", image_url: { url: base64Image } }
        ]
      }
    ];

    const body: any = {
      model: settings.customLlmModel || "gpt-4o",
      messages: messages,
      temperature: 0.7,
    };

    let endpoint = settings.customLlmEndpoint;
    if (endpoint && !endpoint.endsWith('/chat/completions')) {
      endpoint = endpoint.replace(/\/$/, '') + '/chat/completions';
    }

    try {
      const response = await callThirdPartyApi(endpoint, {
        method: "POST",
        headers,
        body,
      });
      if (response.choices?.[0]?.message?.content) {
        return response.choices[0].message.content;
      }
    } catch (e) {
      console.warn("Custom LLM vision extraction failed, falling back to Gemini", e);
    }
  }

  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  const [mimeType, data] = base64Image.split(';base64,');
  const response = await callGeminiWithRetry(() => ai.models.generateContent({
    model: "gemini-3.1-pro-preview",
    contents: {
      parts: [
        { text: prompt },
        { inlineData: { mimeType: mimeType.split(':')[1], data: data } }
      ]
    }
  }));
  return response.text || "";
}

export async function generateAssetImage(prompt: string, type: string, settings: any, aspectRatio: string = "1:1", referenceImage?: string) {
  let typeSpecificRequirements = "";
  if (type === 'roles') {
    typeSpecificRequirements = "- MUST have a pure white background (纯白底色).\n- MUST show the character or animal in a normal, static standing posture without any complex actions or special effects (必须是正常的静态站立姿态，无复杂动作和特效).\n";
  } else if (type === 'props') {
    typeSpecificRequirements = "- MUST have a pure white background (纯白底色).\n";
  } else if (type === 'scenes') {
    typeSpecificRequirements = "- MUST be a panoramic/wide-angle view (全景视角).\n";
  }

  let styleKeywords = "";
  if (referenceImage) {
    try {
      styleKeywords = await extractStyleFromImage(referenceImage, settings);
      console.log("Extracted style keywords:", styleKeywords);
    } catch (e) {
      console.error("Failed to extract style from reference image", e);
    }
  }

  const enhancedPrompt = `
You are an expert AI image generator. Please generate a highly detailed, professional asset design for video production based on the following description.

Description:
${prompt}

${styleKeywords ? `\nCRITICAL: You MUST strictly follow this visual style and subject features extracted from the user's reference image:\n[ ${styleKeywords} ]\n` : ''}

Requirements:
- High definition, sharp details, masterpiece, 4K材质, 8k resolution.
- Clear subject, centered composition.
${typeSpecificRequirements}`;

  if (settings.useCustomImage && settings.customImageEndpoint) {
    // Do not pass referenceImage to avoid rejection by models that don't support image inputs
    return await callCustomImage(enhancedPrompt, settings, undefined);
  }

  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

  const parts: any[] = [];
  parts.push({ text: enhancedPrompt });

  const config: any = {};
  if (aspectRatio && aspectRatio !== "1:1") {
    config.imageConfig = { aspectRatio: aspectRatio as any };
  }

  const generatePromise = callGeminiWithRetry(() => ai.models.generateContent({
    model: 'gemini-2.5-flash-image',
    contents: {
      parts: parts,
    },
    ...(Object.keys(config).length > 0 ? { config } : {})
  }));

  const timeoutPromise = new Promise<never>((_, reject) => {
    setTimeout(() => reject(new Error('Image generation timed out after 60 seconds')), 60000);
  });

  const response = await Promise.race([generatePromise, timeoutPromise]) as any;

  for (const part of response?.candidates?.[0]?.content?.parts || []) {
    if (part.inlineData) {
      const mime = part.inlineData.mimeType || 'image/png';
      return `data:${mime};base64,${part.inlineData.data}`;
    }
  }
  return null;
}

export async function* callCustomLlmStream(prompt: string, settings: any, systemInstruction?: string) {
  const headers: Record<string, string> = {};
  if (settings.customLlmKey) {
    headers["Authorization"] = `Bearer ${settings.customLlmKey}`;
  }

  const messages = [];
  if (systemInstruction) {
    messages.push({ role: "system", content: systemInstruction });
  }
  messages.push({ role: "user", content: prompt });

  const body: any = {
    model: settings.customLlmModel || "gpt-4o",
    messages: messages,
    temperature: 0.7,
    stream: true,
  };

  let endpoint = settings.customLlmEndpoint;
  if (endpoint && !endpoint.endsWith('/chat/completions')) {
    endpoint = endpoint.replace(/\/$/, '') + '/chat/completions';
  }

  const response = await fetch('/api/proxy', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      url: endpoint,
      method: 'POST',
      headers,
      body,
      stream: true,
    })
  });

  if (!response.ok) {
    throw new Error(`HTTP Error ${response.status}`);
  }

  const contentType = response.headers.get('content-type') || '';
  if (contentType.includes('application/json')) {
    // Fallback for endpoints that don't support streaming
    const data = await response.json();
    if (data.choices?.[0]?.message?.content) {
      yield data.choices[0].message.content;
    }
    return;
  }

  if (!response.body) return;

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() || '';

    for (const line of lines) {
      const trimmed = line.trim();
      if (trimmed.startsWith('data: ') && trimmed !== 'data: [DONE]') {
        try {
          const data = JSON.parse(trimmed.slice(6));
          if (data.choices?.[0]?.delta?.content) {
            yield data.choices[0].delta.content;
          }
        } catch (e) {
          // Ignore parse errors for incomplete chunks
        }
      }
    }
  }
}

export async function* generateStoryboardStream(
  settings: any,
  script: string,
  assets: any,
  templates: Record<string, string>
) {
  const cleanAssets = (arr: any[]) => arr.map(({ referenceImage, ...rest }) => rest);

  let prompt = templates.storyboard
    .replace('{{projectName}}', settings.projectName)
    .replace('{{projectName}}', settings.projectName) // Double replace just in case
    .replace('{{visualStyle}}', settings.visualStyle)
    .replace('{{aspectRatio}}', settings.aspectRatio)
    .replace('{{directorStyle}}', settings.directorStyle)
    .replace('{{roles}}', JSON.stringify(cleanAssets(assets.roles)))
    .replace('{{scenes}}', JSON.stringify(cleanAssets(assets.scenes)))
    .replace('{{props}}', JSON.stringify(cleanAssets(assets.props)))
    .replace('{{script}}', script);

  if (settings.useCustomLlm && settings.customLlmEndpoint) {
    const stream = callCustomLlmStream(prompt, settings, templates.reasoning);
    for await (const chunk of stream) {
      yield chunk;
    }
    return;
  }

  const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  
  const response = await ai.models.generateContentStream({
    model: "gemini-3.1-pro-preview",
    contents: prompt,
    config: {
      systemInstruction: templates.reasoning,
      temperature: 0.7,
    },
  });

  for await (const chunk of response) {
    if (chunk.text) {
      yield chunk.text;
    }
  }
}
