/**
 * Feature: Express REST API Routes for RERA Saathi
 *
 * This module wires all HTTP endpoints used by the RERA Saathi React frontend:
 * - GET  /api/health: Cloud Run readiness and service health check.
 * - POST /api/project/check: UP RERA project/builder verification with Google Search grounding.
 * - POST /api/agreement/analyze: Gemini Vision analysis for agreement photos and PDFs.
 * - POST /api/plot/check: Non-RERA plot safety check with GPS/address + optional site photo.
 * - POST /api/saathi/chat: Grounded Hindi/Hinglish/English typed Q&A for Talk to Saathi.
 *
 * Every handler validates request inputs strictly, logs calls via logFunctionCall (which
 * strips inline base64 data automatically), and propagates clean error responses to the UI.
 *
 * Use Cases:
 * 1. Clean Server-Side Secret Isolation: Browser never sees GEMINI_API_KEY.
 * 2. Strict Boundary Validation: Reject empty queries, unsupported MIME types, or oversized files.
 */

import { Router, type NextFunction, type Request, type Response } from 'express';
import { APP_CONFIG } from '../../src/config/appConfig.ts';
import { normalizeAppLanguage } from '../../src/config/languages.ts';
import type { AppLanguage } from '../../src/types/rera.ts';
import { logFunctionCall } from '../../src/utils/logger.ts';
import { analyzeAgreementDocument } from '../services/agreementVisionService.ts';
import { checkNonReraPlot } from '../services/plotCheckService.ts';
import { checkIndiaReraProject } from '../services/projectCheckService.ts';
import { answerSaathiTextQuestion } from '../services/saathiChatService.ts';
import { getTranslatedUiBundle } from '../services/translationService.ts';
import { allowVisitorRequest } from '../services/usageLimits.ts';

/**
 * Normalizes incoming language parameters cleanly to a supported AppLanguage code.
 *
 * @param value - Unknown language parameter from JSON body.
 * @returns Validated AppLanguage.
 */
function normalizeLanguage(value: unknown): AppLanguage {
  return normalizeAppLanguage(value);
}

/**
 * Creates the Express Router containing all RERA Saathi REST API endpoints.
 *
 * @returns Configured Express Router.
 */
export function createReraApiRouter(): Router {
  logFunctionCall('createReraApiRouter', {});
  const router = Router();

  router.get('/health', (_req: Request, res: Response) => {
    logFunctionCall('GET /api/health', {});
    res.json({
      status: 'ok',
      service: APP_CONFIG.app.name,
      region: APP_CONFIG.app.defaultRegion,
    });
  });

  // Every POST route below can call Gemini, so limit how often one visitor can use them.
  router.use((req: Request, res: Response, next: NextFunction) => {
    if (req.method !== 'POST' || allowVisitorRequest(req.ip ?? 'unknown')) {
      next();
      return;
    }
    const language = normalizeLanguage((req.body as { language?: string } | undefined)?.language);
    res.status(429).json({
      error:
        language === 'hi'
          ? 'आपने इस घंटे की सीमा पूरी कर ली है। कृपया थोड़ी देर बाद फिर कोशिश करें।'
          : 'You have reached the hourly limit. Please try again a little later.',
    });
  });

  router.post('/project/check', async (req: Request, res: Response) => {
    const body = req.body as {
      query?: string;
      language?: string;
      selectedCandidate?: {
        projectName?: string;
        builderName?: string;
        city?: string;
        state?: string;
      };
    };
    const language = normalizeLanguage(body?.language);
    logFunctionCall('POST /api/project/check', {
      query: body?.query,
      language,
      selectedCity: body?.selectedCandidate?.city,
      selectedState: body?.selectedCandidate?.state,
    });

    if (!body?.query || typeof body.query !== 'string' || body.query.trim().length < 2) {
      res.status(400).json({
        error:
          language === 'hi'
            ? 'कृपया प्रोजेक्ट का नाम, बिल्डर का नाम या RERA नंबर दर्ज करें।'
            : 'Please enter a project name, builder name, or RERA number.',
      });
      return;
    }

    const rawCandidate = body.selectedCandidate;
    const selectedCandidate =
      rawCandidate &&
      typeof rawCandidate.city === 'string' &&
      typeof rawCandidate.state === 'string' &&
      rawCandidate.city.trim() &&
      rawCandidate.state.trim()
        ? {
            projectName:
              typeof rawCandidate.projectName === 'string' && rawCandidate.projectName.trim()
                ? rawCandidate.projectName.trim()
                : body.query.trim(),
            builderName:
              typeof rawCandidate.builderName === 'string' && rawCandidate.builderName.trim()
                ? rawCandidate.builderName.trim()
                : undefined,
            city: rawCandidate.city.trim(),
            state: rawCandidate.state.trim(),
          }
        : undefined;

    try {
      const result = await checkIndiaReraProject({
        query: body.query.trim(),
        language,
        selectedCandidate,
      });
      res.json(result);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unable to check project right now.';
      res.status(500).json({ error: message });
    }
  });

  router.post('/agreement/analyze', async (req: Request, res: Response) => {
    const body = req.body as {
      base64Data?: string;
      mimeType?: string;
      fileName?: string;
      language?: string;
    };
    const language = normalizeLanguage(body?.language);
    logFunctionCall('POST /api/agreement/analyze', {
      fileName: body?.fileName,
      mimeType: body?.mimeType,
      data: body?.base64Data,
      language,
    });

    if (!body?.base64Data || typeof body.base64Data !== 'string') {
      res.status(400).json({
        error:
          language === 'hi'
            ? 'कृपया दस्तावेज़ की फ़ोटो या PDF अपलोड करें।'
            : 'Please upload a photo or PDF of your document.',
      });
      return;
    }

    const allowedTypes = APP_CONFIG.uploads.acceptedAgreementTypes as readonly string[];
    if (!body.mimeType || !allowedTypes.includes(body.mimeType)) {
      res.status(400).json({
        error: 'Unsupported file format. Please upload a JPG, PNG, WebP photo or a PDF file.',
      });
      return;
    }

    const estimatedBytes = Math.ceil((body.base64Data.length * 3) / 4);
    if (estimatedBytes > APP_CONFIG.uploads.maxFileSizeBytes) {
      res.status(413).json({
        error: 'File exceeds the 12 MB upload limit. Please compress or upload fewer pages.',
      });
      return;
    }

    try {
      const analysis = await analyzeAgreementDocument({
        base64Data: body.base64Data,
        mimeType: body.mimeType,
        fileName: body.fileName?.trim() || 'agreement-document',
        language,
      });
      res.json({ analysis });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unable to analyze document right now.';
      res.status(500).json({ error: message });
    }
  });

  router.post('/plot/check', async (req: Request, res: Response) => {
    const body = req.body as {
      address?: string;
      coordinates?: { latitude: number; longitude: number };
      photoBase64?: string;
      photoMimeType?: string;
      language?: string;
    };
    const language = normalizeLanguage(body?.language);
    logFunctionCall('POST /api/plot/check', {
      address: body?.address,
      coordinates: body?.coordinates,
      hasPhoto: Boolean(body?.photoBase64),
      data: body?.photoBase64,
      language,
    });

    const hasAddress = typeof body?.address === 'string' && body.address.trim().length >= 3;
    const hasCoords =
      body?.coordinates &&
      typeof body.coordinates.latitude === 'number' &&
      typeof body.coordinates.longitude === 'number' &&
      Number.isFinite(body.coordinates.latitude) &&
      Number.isFinite(body.coordinates.longitude);

    if (!hasAddress && !hasCoords) {
      res.status(400).json({
        error:
          language === 'hi'
            ? 'कृपया अपनी GPS लोकेशन साझा करें या कॉलोनी / गाँव / खसरा पता लिखें।'
            : 'Please share your GPS location or enter an address, colony, or village/khasra area.',
      });
      return;
    }

    if (body.photoBase64 && body.photoMimeType) {
      const allowedImageTypes = APP_CONFIG.uploads.acceptedPlotImageTypes as readonly string[];
      if (!allowedImageTypes.includes(body.photoMimeType)) {
        res.status(400).json({
          error: 'Plot photo must be a JPG, PNG, or WebP image.',
        });
        return;
      }
    }

    try {
      const report = await checkNonReraPlot({
        address: hasAddress ? body.address?.trim() : undefined,
        coordinates: hasCoords ? body.coordinates : undefined,
        photoBase64: body.photoBase64,
        photoMimeType: body.photoMimeType,
        language,
      });
      res.json({ report });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unable to check plot right now.';
      res.status(500).json({ error: message });
    }
  });

  router.post('/saathi/chat', async (req: Request, res: Response) => {
    const body = req.body as {
      question?: string;
      history?: Array<{ role: 'user' | 'saathi'; text: string }>;
      language?: string;
    };
    const language = normalizeLanguage(body?.language);
    logFunctionCall('POST /api/saathi/chat', {
      question: body?.question,
      language,
    });

    if (!body?.question || typeof body.question !== 'string' || body.question.trim().length < 2) {
      res.status(400).json({
        error:
          language === 'hi'
            ? 'कृपया अपना सवाल लिखें।'
            : 'Please enter your question first.',
      });
      return;
    }

    try {
      const answer = await answerSaathiTextQuestion({
        question: body.question.trim().slice(0, 2000),
        history: Array.isArray(body.history) ? body.history : [],
        language,
      });
      res.json(answer);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unable to answer right now.';
      res.status(500).json({ error: message });
    }
  });

  router.post('/translate/ui', async (req: Request, res: Response) => {
    const body = req.body as { language?: string };
    const language = normalizeLanguage(body?.language);
    logFunctionCall('POST /api/translate/ui', { language });

    try {
      const bundle = await getTranslatedUiBundle(language);
      res.json({ language, bundle });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Unable to translate UI right now.';
      res.status(500).json({ error: message });
    }
  });

  return router;
}
