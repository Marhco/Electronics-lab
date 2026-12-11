import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '15mb' }));

  // Health & integration availability endpoint
  app.get('/api/health', (_req, res) => {
    const aiConfigured = Boolean(
      process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY'
    );
    res.json({ ok: true, aiConfigured });
  });

  // Contextual AI Electronics Assistant
  app.post('/api/ai/assistant', async (req, res) => {
    const ai = getAiClient();
    if (!ai) {
      return res.status(503).json({
        error:
          'AI Electronics Assistant is unavailable because the server Gemini API key is not configured.',
      });
    }

    try {
      const {
        question,
        history = [],
        selectedComponent = null,
        constructionMode = true,
        activeView = 'circuit-builder',
      } = req.body ?? {};

      if (!question || typeof question !== 'string' || !question.trim()) {
        return res.status(400).json({ error: 'A question is required.' });
      }

      const constructionGuard = constructionMode
        ? [
            'CRITICAL CONSTRUCTION-MODE RULE: The user is currently building a circuit before pressing START TEST.',
            'Do NOT critique their current circuit wiring, do NOT warn them about wiring mistakes or polarity errors in their workspace, and do NOT give unsolicited corrections or tell them whether their circuit will work.',
            'Explain general component theory, datasheets, pin functions, testing procedures, or purchasing options neutrally.',
          ].join(' ')
        : 'The user has already run a test or is inspecting hardware/reference material. You may discuss diagnostic principles and explain observed test results accurately.';

      const componentContext = selectedComponent
        ? `Currently selected component context:\n${JSON.stringify(selectedComponent, null, 2)}`
        : 'No specific component is currently selected.';

      const systemInstruction = [
        'You are a senior electronics engineer, PCB repair technician, and technical instructor inside Electronics Lab.',
        'Be concise, technically accurate, and structured. Always use proper SI units (V, mA, Ω, µF, W, MHz).',
        'Never fabricate prices, live stock counts, undocumented pinouts, or unverified datasheet claims. If a specification depends on the exact variant or datasheet, state that clearly.',
        `Active view: ${activeView}.`,
        constructionGuard,
        componentContext,
      ].join('\n\n');

      const conversationText = Array.isArray(history)
        ? history
            .slice(-6)
            .map((m: { role?: string; content?: string }) =>
              `${m.role === 'user' ? 'User' : 'Assistant'}: ${String(m.content ?? '').slice(0, 1200)}`
            )
            .join('\n')
        : '';

      const prompt = conversationText
        ? `${conversationText}\nUser: ${question.trim()}`
        : question.trim();

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          systemInstruction,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        },
      });

      const answer = response.text?.trim();
      if (!answer) {
        return res.status(502).json({ error: 'Model returned an empty response.' });
      }

      res.json({ answer });
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Unexpected server error';
      res.status(500).json({ error: `AI Assistant error: ${message}` });
    }
  });

  // AI-Assisted PCB Photograph Component Recognition
  app.post('/api/ai/analyze-board', async (req, res) => {
    const ai = getAiClient();
    if (!ai) {
      return res.status(503).json({
        error:
          'AI board photograph analysis is unavailable because the server Gemini API key is not configured.',
      });
    }

    try {
      const { imageBase64, mimeType = 'image/jpeg', boardNotes = '' } = req.body ?? {};
      if (!imageBase64 || typeof imageBase64 !== 'string') {
        return res.status(400).json({ error: 'An image payload is required.' });
      }

      const cleanBase64 = imageBase64.includes(',')
        ? imageBase64.split(',')[1]
        : imageBase64;

      const systemInstruction = [
        'You are an expert PCB reverse-engineering and microsoldering specialist.',
        'Inspect the uploaded circuit board photograph carefully.',
        'Identify visible electronic components, read any legible silkscreen reference designators (e.g., U1, Q3, R12, C4, L1, F1) and package markings, classify package types (SOIC-8, QFN-48, BGA, TO-252, 0603 SMD, electrolytic radial, connector, etc.), and suggest possible manufacturer part numbers ONLY when markings actually support them.',
        'Use honest confidence tiers:',
        '- "confirmed": exact part marking clearly legible and uniquely identifies the IC/part.',
        '- "probable": strong visual/marking match with minor ambiguity.',
        '- "possible": category and package clear, exact part number uncertain.',
        '- "unknown": unmarked or blurry component.',
        'NEVER claim to know the exact capacitance/resistance of an unmarked ceramic MLCC capacitor or hidden internal traces on a multilayer PCB.',
        'For any uncertain or unknown component, explain in missingInfo what macro photograph, silkscreen reading, boardview/schematic, or out-of-circuit multimeter/LCR measurement is required.',
        'Return bounding boxes normalized from 0 to 100 (percentage of image width and height) for x, y, width, height.',
      ].join('\n');

      const promptText = boardNotes
        ? `Analyze this circuit board photograph and detect major visible components. User notes: ${boardNotes}`
        : 'Analyze this circuit board photograph and detect major visible electronic components, readable markings, reference designators, packages, and limitations.';

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: {
          parts: [
            {
              inlineData: {
                mimeType,
                data: cleanBase64,
              },
            },
            { text: promptText },
          ],
        },
        config: {
          systemInstruction,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              boardSummary: {
                type: Type.STRING,
                description: 'Concise summary of the board type, visible subsystems, and image clarity.',
              },
              limitations: {
                type: Type.STRING,
                description:
                  'Honest technical statement of what cannot be determined from this photograph alone (e.g., unmarked MLCC values, buried PCB layers, internal faults).',
              },
              components: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    name: { type: Type.STRING },
                    designator: { type: Type.STRING },
                    category: { type: Type.STRING },
                    packageType: { type: Type.STRING },
                    markingsRead: { type: Type.STRING },
                    suggestedPartNumber: { type: Type.STRING },
                    manufacturer: { type: Type.STRING },
                    confidence: {
                      type: Type.STRING,
                      description: 'One of: confirmed, probable, possible, unknown',
                    },
                    functionSummary: { type: Type.STRING },
                    missingInfo: { type: Type.STRING },
                    x: { type: Type.NUMBER, description: 'Left coordinate 0-100%' },
                    y: { type: Type.NUMBER, description: 'Top coordinate 0-100%' },
                    width: { type: Type.NUMBER, description: 'Box width 0-100%' },
                    height: { type: Type.NUMBER, description: 'Box height 0-100%' },
                  },
                },
              },
            },
          },
        },
      });

      const raw = (response.text ?? '{}').trim();
      const parsed = JSON.parse(raw);
      res.json(parsed);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Unexpected image analysis error';
      res.status(500).json({ error: `Board analysis failed: ${message}` });
    }
  });

  // Single Electronic Component Identification from User Camera Photo (Photo-Only Inventory)
  app.post('/api/ai/identify-part', async (req, res) => {
    const ai = getAiClient();
    if (!ai) {
      return res.status(503).json({
        error:
          'Photo component identification is unavailable because the server Gemini API key is not configured.',
      });
    }

    try {
      const { imageBase64, mimeType = 'image/jpeg', userHint = '' } = req.body ?? {};
      if (!imageBase64 || typeof imageBase64 !== 'string') {
        return res.status(400).json({ error: 'A photo payload is required.' });
      }

      const cleanBase64 = imageBase64.includes(',')
        ? imageBase64.split(',')[1]
        : imageBase64;

      const supportedTypeIds = [
        'battery_9v',
        'battery_18650',
        'bench_psu',
        'usb_power',
        'reg_lm7805',
        'buck_lm2596',
        'bms_tp4056',
        'resistor',
        'smd_resistor',
        'potentiometer',
        'capacitor_ceramic',
        'capacitor_electrolytic',
        'inductor',
        'thermistor',
        'diode_1n4007',
        'led_red',
        'led_green',
        'led_blue',
        'transistor_2n2222',
        'mosfet_irf540n',
        'ic_ne555',
        'bios_w25q128',
        'eeprom_24c256',
        'vrm_drmos',
        'ec_ite8987',
        'cpu_x86',
        'switch_spst',
        'button_tactile',
        'fuse',
        'relay_5v',
        'motor_dc',
        'fan_12v',
        'speaker_8ohm',
        'terminal_block',
      ];

      const systemInstruction = [
        'You are a friendly, accurate electronics technician identifying a single real-world electronic component from a user photograph for their personal Electronics Lab inventory.',
        'First determine whether the photo actually depicts an electronic or electrical component, circuit part, battery, wire/connector, sensor, motor, or IC.',
        'If the photo does NOT show an electronic/electrical component (for example, a person, furniture, food, weapon/firearm part, or unrelated everyday object), set isElectronicComponent to false and explain politely in rejectionReason that Electronics Lab only scans electronic components.',
        `When isElectronicComponent is true, map matchedTypeId to the single closest ID from this exact list: ${supportedTypeIds.join(', ')}.`,
        'Write name and summary in very simple, plain English that a beginner can immediately understand.',
        'Be strictly honest about identification confidence ("confirmed", "probable", "possible", or "unknown"). Never fabricate hidden part numbers or unmarked MLCC capacitor values.',
        'If a clear resistance value in ohms (from resistor color bands or SMD code) or voltage in volts (from a battery label like 9V or 3.7V) is visibly readable, populate detectedResistanceOhms or detectedVoltageV; otherwise set them to 0.',
      ].join('\n');

      const promptText = userHint
        ? `Identify the electronic component in this photo. User note: ${String(userHint).slice(0, 300)}`
        : 'Identify the electronic component in this photo so the user can add it to their Electronics Lab inventory.';

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: {
          parts: [
            {
              inlineData: {
                mimeType,
                data: cleanBase64,
              },
            },
            { text: promptText },
          ],
        },
        config: {
          systemInstruction,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              isElectronicComponent: { type: Type.BOOLEAN },
              rejectionReason: { type: Type.STRING },
              matchedTypeId: { type: Type.STRING },
              name: { type: Type.STRING },
              category: { type: Type.STRING },
              partNumber: { type: Type.STRING },
              manufacturer: { type: Type.STRING },
              packageType: { type: Type.STRING },
              confidence: {
                type: Type.STRING,
                description: 'One of: confirmed, probable, possible, unknown',
              },
              summary: { type: Type.STRING },
              limitationsNote: { type: Type.STRING },
              detectedResistanceOhms: { type: Type.NUMBER },
              detectedVoltageV: { type: Type.NUMBER },
            },
          },
        },
      });

      const raw = (response.text ?? '{}').trim();
      const parsed = JSON.parse(raw);
      res.json(parsed);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Unexpected photo identification error';
      res.status(500).json({ error: `Part identification failed: ${message}` });
    }
  });

  if (process.env.NODE_ENV === 'production') {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Electronics Lab server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
