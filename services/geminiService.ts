
import { GoogleGenAI } from "@google/genai";

// A collection of snarky, high-energy fallbacks for when the AI is unavailable
const fallbacks = [
  "Incredible driving! The sun is shining on you today.",
  "Try watching the road, not the beach!",
  "That car looked shiny. Emphasis on 'looked'.",
  "The sidewalk is not a shortcut, pilot.",
  "Engine status: Overheated. Skill status: Missing.",
  "Driving like you're late for a vacation you can't afford.",
  "Masterful evasion. The coastal patrol respects you.",
  "Another one totals in broad daylight. Restarting simulation.",
  "I've seen better driving from a distracted tourist.",
  "System report: Sun glare? No, just bad driving.",
  "You call that a merge? I call that a road hazard.",
  "High score achieved. Sunblock level: Insufficient.",
  "Visual sensors indicate... you're a menace to traffic.",
  "Speed limit ignored. Coastal laws broken.",
  "The ocean is over there, the wall is right here. You chose the wall.",
  "Level cleared? I call it a lucky escape from a fender bender."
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
      contents: `You are a snarky, high-energy racing announcer for a bright, sunny coastal endless driver game called City Raser. 
      The player just ${reason}. Their total score was ${score}. 
      Give a short, one-sentence punchy comment. If they cleared a level, congratulate them with a hint of sarcasm about the next level being harder. 
      If they crashed, roast them for failing a specific sector in broad daylight. If they won the whole game, be genuinely (but briefly) impressed.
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
