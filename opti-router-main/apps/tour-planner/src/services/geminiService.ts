import { GoogleGenAI, Type } from "@google/genai";
import type { Retailer, Staff, TourPlan, DailyRoute } from '../types';

const getClient = () => {
  const apiKey = import.meta.env.VITE_GEMINI_API_KEY || import.meta.env.VITE_API_KEY;
  if (!apiKey) return null;
  return new GoogleGenAI({ apiKey });
};

export const generateOptimizedPlan = async (
  planName: string,
  startDate: string,
  endDate: string,
  retailers: Retailer[],
  staff: Staff[]
): Promise<TourPlan> => {
  const ai = getClient();

  // If no API Key, return a mock deterministic result for demo purposes
  if (!ai) {
    console.warn("No API Key found. Using mock optimization.");
    return mockOptimization(planName, startDate, endDate, retailers, staff);
  }

  try {
    const prompt = `
      You are an expert logistics and route planning assistant.
      I have a list of Retailers and Staff.

      Goal: Create an optimized tour plan for the date range ${startDate} to ${endDate}.

      Constraints:
      1. Distribute retailers among staff based on availability.
      2. Prioritize HIGH priority retailers.
      3. Assume each visit takes 1 hour.
      4. Group retailers geographically if possible (based on rough Lat/Lng proximity).

      Data:
      Retailers: ${JSON.stringify(retailers.map(r => ({ id: r.id, name: r.name, lat: r.lat, lng: r.lng, priority: r.priority })))}
      Staff: ${JSON.stringify(staff.map(s => ({ id: s.id, name: s.name })))}

      Return JSON conforming to the TourPlan schema structure, specifically populate the 'routes' array.
    `;

    const response = await ai.models.generateContent({
      model: 'gemini-3-flash-preview',
      contents: prompt,
      config: {
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            routes: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  staffId: { type: Type.STRING },
                  date: { type: Type.STRING },
                  totalDistanceKm: { type: Type.NUMBER },
                  visits: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        id: { type: Type.STRING },
                        retailerId: { type: Type.STRING },
                        status: { type: Type.STRING, enum: ['PENDING'] },
                        scheduledTime: { type: Type.STRING }
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    });

    const result = JSON.parse(response.text || '{}');

    // Construct full TourPlan object
    const tourPlan: TourPlan = {
      id: `plan-${Date.now()}`,
      name: planName,
      createdAt: new Date().toISOString(),
      createdBy: 'AI_OPTIMIZER',
      startDate,
      endDate,
      status: 'DRAFT',
      routes: result.routes || []
    };

    return tourPlan;

  } catch (error) {
    console.error("Gemini optimization failed:", error);
    return mockOptimization(planName, startDate, endDate, retailers, staff);
  }
};

// Fallback logic if API key is missing or fails
const mockOptimization = (
  planName: string,
  startDate: string,
  endDate: string,
  retailers: Retailer[],
  staff: Staff[]
): TourPlan => {
  const routes: DailyRoute[] = [];

  // Simple round robin assignment
  staff.forEach((s, index) => {
    const assignedRetailers = retailers.filter((_, i) => i % staff.length === index);

    if (assignedRetailers.length > 0) {
      routes.push({
        staffId: s.id,
        date: startDate,
        totalDistanceKm: Math.floor(Math.random() * 50) + 10,
        visits: assignedRetailers.map(r => ({
          id: `v-${Math.random().toString(36).substr(2, 9)}`,
          retailerId: r.id,
          status: 'PENDING',
          scheduledTime: `${startDate}T09:00:00.000Z`
        }))
      });
    }
  });

  return {
    id: `plan-${Date.now()}`,
    name: planName,
    createdAt: new Date().toISOString(),
    createdBy: 'SYSTEM_FALLBACK',
    startDate,
    endDate,
    status: 'DRAFT',
    routes
  };
};
