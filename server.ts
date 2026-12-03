import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

type AnnouncementType = 'deposit' | 'withdrawal';

const ANNOUNCEMENT_SCRIPTS: Record<
  AnnouncementType,
  { text: string; style: string; voiceName: string }
> = {
  deposit: {
    text: 'सर, आपका रिक्वेस्ट सेंड कर दिया है। कुछ टाइम रुकिए, डिपॉजिट ऐड हो जाएगा।',
    style:
      'Warm, calm, smooth, polite Indian Hindi voice assistant speaking naturally at a relaxed, steady pace with soft clarity',
    voiceName: 'Kore',
  },
  withdrawal: {
    text: 'सर, आपका विड्रॉल रिक्वेस्ट भेज दिया है। कुछ टाइम वेट करिए, रिसीव हो जाएगा।',
    style:
      'Warm, calm, smooth, polite Indian Hindi voice assistant speaking naturally at a relaxed, steady pace with soft clarity',
    voiceName: 'Kore',
  },
};

const ttsCache = new Map<AnnouncementType, Buffer>();
const ttsInFlight = new Map<AnnouncementType, Promise<Buffer>>();

let geminiClient: GoogleGenAI | null = null;

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  if (!geminiClient) {
    geminiClient = new GoogleGenAI({
      apiKey,
      apiVersion: 'v1beta',
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  }
  return geminiClient;
}

async function generateAnnouncementAudio(type: AnnouncementType): Promise<Buffer> {
  const cached = ttsCache.get(type);
  if (cached) {
    return cached;
  }

  const pending = ttsInFlight.get(type);
  if (pending) {
    return pending;
  }

  const ai = getGeminiClient();
  if (!ai) {
    throw new Error('GEMINI_API_KEY is not configured');
  }

  const script = ANNOUNCEMENT_SCRIPTS[type];
  const job = (async () => {
    const response = await ai.models.generateContent({
      model: 'gemini-3.8-flash-lite-tts',
      contents: [
        {
          role: 'user',
          parts: [
            {
              text: script.text,
              speechMetadata: {
                style: script.style,
              },
            },
          ],
        },
      ],
      config: {
        responseModalities: ['AUDIO'],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: {
              voiceName: script.voiceName,
            },
          },
        },
      },
    });

    const parts = response.candidates?.[0]?.content?.parts ?? [];
    const audioPart = parts.find((part) => part.inlineData?.data);
    const base64Audio = audioPart?.inlineData?.data;

    if (!base64Audio) {
      throw new Error('TTS model returned no audio data');
    }

    const wavBuffer = Buffer.from(base64Audio, 'base64');
    ttsCache.set(type, wavBuffer);
    return wavBuffer;
  })();

  ttsInFlight.set(type, job);
  try {
    return await job;
  } finally {
    ttsInFlight.delete(type);
  }
}

async function startServer() {
  const app = express();
  const port = Number(process.env.PORT) || 3000;

  app.get('/api/tts', async (req, res) => {
    const rawType = typeof req.query.type === 'string' ? req.query.type.toLowerCase() : '';
    if (rawType !== 'deposit' && rawType !== 'withdrawal') {
      res.status(400).json({ error: 'Invalid type. Use deposit or withdrawal.' });
      return;
    }

    try {
      const wavBuffer = await generateAnnouncementAudio(rawType);
      res.setHeader('Content-Type', 'audio/wav');
      res.setHeader('Content-Length', String(wavBuffer.length));
      res.setHeader('Cache-Control', 'public, max-age=86400');
      res.status(200).send(wavBuffer);
    } catch (err) {
      console.error('TTS generation error:', err instanceof Error ? err.message : err);
      res.status(503).json({ error: 'Voice service temporarily unavailable' });
    }
  });

  app.get('/api/resolve-image', async (req, res) => {
    const rawUrl = typeof req.query.url === 'string' ? req.query.url.trim() : '';
    if (!rawUrl) {
      res.status(400).json({ error: 'Missing url parameter' });
      return;
    }

    try {
      const parsed = new URL(rawUrl);
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
        res.status(400).json({ error: 'Invalid protocol' });
        return;
      }

      const response = await fetch(parsed.toString(), {
        headers: {
          'User-Agent':
            'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
          Accept: 'text/html,application/xhtml+xml,image/*,*/*;q=0.8',
        },
      });

      const contentType = response.headers.get('content-type') || '';
      if (contentType.startsWith('image/')) {
        res.json({ directUrl: parsed.toString() });
        return;
      }

      const html = await response.text();
      const ogMatch =
        html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i) ||
        html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i) ||
        html.match(/<link[^>]+rel=["']image_src["'][^>]+href=["']([^"']+)["']/i) ||
        html.match(/https:\/\/i\.ibb\.co\/[a-zA-Z0-9/_.-]+\.(?:png|jpg|jpeg|webp|gif)/i);

      if (ogMatch) {
        const directUrl = (ogMatch[1] || ogMatch[0]).trim();
        res.json({ directUrl });
        return;
      }

      res.json({ directUrl: parsed.toString() });
    } catch (err) {
      console.error('Image resolve error:', err instanceof Error ? err.message : err);
      res.json({ directUrl: rawUrl });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    process.env.DISABLE_HMR = 'true';
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ws: false,
        hmr: false,
      },
      appType: 'spa',
    });

    // When HMR/WS is disabled in middlewareMode, Vite 8's default /@vite/client
    // still tries to connect a WebSocket to port 24678. Serve a clean shim that
    // preserves CSS injection and module hot-context exports with zero WebSockets.
    app.get('/@vite/client', (_req, res) => {
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      res.setHeader('Cache-Control', 'no-cache');
      res.status(200).send(`
const sheetsMap = new Map();
const linkSheetsMap = new Map();
if ("document" in globalThis) {
  document.querySelectorAll("style[data-vite-dev-id]").forEach((el) => {
    sheetsMap.set(el.getAttribute("data-vite-dev-id"), el);
  });
  document.querySelectorAll('link[rel="stylesheet"][data-vite-dev-id]').forEach((el) => {
    linkSheetsMap.set(el.getAttribute("data-vite-dev-id"), el);
  });
}
const cspNonce = "document" in globalThis ? document.querySelector("meta[property=csp-nonce]")?.nonce : undefined;
let lastInsertedStyle;
export function updateStyle(id, content) {
  if (linkSheetsMap.has(id)) return;
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement("style");
    style.setAttribute("type", "text/css");
    style.setAttribute("data-vite-dev-id", id);
    style.textContent = content;
    if (cspNonce) style.setAttribute("nonce", cspNonce);
    if (!lastInsertedStyle) {
      document.head.appendChild(style);
      setTimeout(() => { lastInsertedStyle = undefined; }, 0);
    } else {
      lastInsertedStyle.insertAdjacentElement("afterend", style);
    }
    lastInsertedStyle = style;
  } else if (style.textContent !== content) {
    style.textContent = content;
  }
  sheetsMap.set(id, style);
}
export function removeStyle(id) {
  if (linkSheetsMap.has(id)) {
    document.querySelectorAll(\`link[rel="stylesheet"][data-vite-dev-id="\${CSS.escape(id)}"]\`).forEach((el) => el.remove());
    linkSheetsMap.delete(id);
  }
  const style = sheetsMap.get(id);
  if (style) {
    document.head.removeChild(style);
    sheetsMap.delete(id);
  }
}
export function createHotContext() {
  const data = {};
  return {
    get data() { return data; },
    accept() {},
    acceptDeps() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    decline() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
export function injectQuery(url, queryToInject) {
  if (url[0] !== "." && url[0] !== "/") return url;
  const pathname = url.replace(/[?#].*$/, "");
  const { search, hash } = new URL(url, "http://vite.dev");
  return \`\${pathname}?\${queryToInject}\${search ? "&" + search.slice(1) : ""}\${hash || ""}\`;
}
const BaseEl = globalThis.HTMLElement || class {};
export class ErrorOverlay extends BaseEl {}
`);
    });

    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
