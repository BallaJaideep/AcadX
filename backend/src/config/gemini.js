// src/config/gemini.js
import { GoogleGenerativeAI } from "@google/generative-ai";
import crypto from "crypto";
import dotenv from "dotenv";

dotenv.config();

const apiKey = process.env.GEMINI_API_KEY;
export const hasGeminiKey = Boolean(apiKey);
export const genAI = hasGeminiKey ? new GoogleGenerativeAI(apiKey) : null;

// Primary working models with automatic fallback
const FALLBACK_MODELS = [
  "gemini-2.5-flash",
  "gemini-2.0-flash",
  "gemini-1.5-flash",
];

// In-memory LRU-like cache for Gemini API requests (reduces quota usage & latency)
const responseCache = new Map();
const MAX_CACHE_ENTRIES = 250;
const CACHE_TTL_MS = 60 * 60 * 1000; // 1 hour TTL

/**
 * Computes a hash key from prompt and options
 */
const getCacheKey = (prompt, options) => {
  const modelConfigStr = JSON.stringify(options?.modelConfig || {});
  return crypto.createHash("sha256").update(prompt + modelConfigStr).digest("hex");
};

/**
 * Executes generateContent with in-memory caching and automatic fallback.
 * @param {string} prompt 
 * @param {object} options
 * @returns {Promise<string>}
 */
export const generateGeminiContent = async (prompt, options = {}) => {
  if (!genAI) {
    throw new Error("GEMINI_API_KEY is not configured in environment variables.");
  }

  // Check cache unless explicitly bypassed
  const cacheKey = getCacheKey(prompt, options);
  if (!options.bypassCache) {
    const cached = responseCache.get(cacheKey);
    if (cached && Date.now() - cached.timestamp < CACHE_TTL_MS) {
      return cached.text;
    }
  }

  const modelList = options.models || FALLBACK_MODELS;
  let lastError = null;

  for (const modelName of modelList) {
    try {
      const model = genAI.getGenerativeModel({ model: modelName, ...options.modelConfig });
      
      const timeoutDuration = options.timeoutMs || 25000;
      const timeoutPromise = new Promise((_, reject) => 
        setTimeout(() => reject(new Error(`Model ${modelName} timed out after ${timeoutDuration}ms`)), timeoutDuration)
      );

      const result = await Promise.race([
        model.generateContent(prompt),
        timeoutPromise,
      ]);

      const text = result.response.text();
      if (text && text.trim()) {
        // Store in cache
        if (responseCache.size >= MAX_CACHE_ENTRIES) {
          const oldestKey = responseCache.keys().next().value;
          responseCache.delete(oldestKey);
        }
        responseCache.set(cacheKey, { text, timestamp: Date.now() });
        return text;
      }
    } catch (err) {
      console.warn(`⚠️ Gemini model '${modelName}' failed: ${err.message}. Trying next available model...`);
      lastError = err;
    }
  }

  throw new Error(`All Gemini models failed. Last error: ${lastError?.message || "Unknown error"}`);
};

export default genAI;
