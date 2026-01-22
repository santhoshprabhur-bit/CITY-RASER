
import { GoogleGenAI } from "@google/genai";

// A collection of snarky, high-energy fallbacks for when the AI is unavailable
const fallbacks = [
  "Incredible driving! You own these streets.",
  "Try using the brakes next time... oh wait, you don't have any.",
  "That car looked expensive. Emphasis on 'looked'.",
  "The sidewalk is not a lane, pilot.",
  "Engine status: Liquid. Skill status: Missing.",
  "You're driving like you have a death wish and a zero balance.",
  "Masterful evasion. The grid respects you today.",
  "Another one bites the asphalt. Restarting simulation.",
  "I've seen better driving from a broken toaster.",
  "System report: Pilot error. Solution: New pilot.",
  "You call that racing? I call that a parking violation.",
  "High score achieved. Pride level: Critical.",
  "Visual sensors indicate... you are terrible at this.",
  "Speed limit ignored. Skill limit reached.",
  "The road is for cars, the wall is for posters. You are now a poster."
];

/**
 * Utility to wait for a specified duration
 */
const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

/**
 * Fetches snarky AI commentary with retry logic and fallbacks.
 * Handles 429 Resource Exhausted errors using exponential backoff.
 */
export const getAICommentary = async (score: number, reason: string, attempt: number = 0): Promise<string> => {
  const maxRetries = 2; // Maximum number of retries for rate limits
  
  try {
    // Create instance inside the function as per guidelines to avoid top-level process.env access issues
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    
    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: `You are a snarky, high-energy racing announcer for an 80s synthwave endless driver game called Neon Velocity. 
      The player just ${reason}. Their score was ${score}. 
      Give a short, one-sentence punchy comment. If they crashed, roast them a little. If they did well, give them some street cred.
      Keep it under 15 words.`,
      config: {
        temperature: 0.9,
        topP: 0.95,
      }
    });

    const text = response.text?.trim();
    
    if (!text) {
      throw new Error("Empty AI response received.");
    }
    
    return text;
  } catch (error: any) {
    // Detect rate limit (429) or Resource Exhausted errors
    const isRateLimited = 
      error?.status === 429 || 
      error?.message?.includes("429") || 
      error?.message?.includes("RESOURCE_EXHAUSTED") ||
      error?.message?.includes("quota");

    if (isRateLimited && attempt < maxRetries) {
      // Exponential backoff: 2s, 4s, etc.
      const waitTime = Math.pow(2, attempt + 1) * 1000;
      console.warn(`Gemini API rate limited. Retrying in ${waitTime}ms (Attempt ${attempt + 1}/${maxRetries})...`);
      await sleep(waitTime);
      return getAICommentary(score, reason, attempt + 1);
    }

    // Log the actual error for debugging
    console.error("AI Commentary Service Error:", error);

    // Return a random fallback to keep the game immersive if the API stays exhausted
    return fallbacks[Math.floor(Math.random() * fallbacks.length)];
  }
};
