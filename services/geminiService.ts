import { GoogleGenAI, Modality } from "@google/genai";
import { GroundingSource } from "../types";

const apiKey = process.env.API_KEY;

// Initialize client
const ai = new GoogleGenAI({ apiKey: apiKey || '' });

const BASE_SYSTEM_INSTRUCTION = `
Sen AsilbekAi, professional sun'iy intellekt yordamchisisan.
Sening maqsading foydalanuvchilarga aniq, tartibli va foydali ma'lumotlarni taqdim etishdir.
Javoblarni o'zbek tilida ber.

Javob berish uslubi:
- Javoblar ixcham, londa va aniq bo'lsin.
- Ortiqcha uzun gaplardan va keraksiz tafsilotlardan saqlaning.
- Javob juda qisqa bo'lib qolmasin, asosiy mazmun to'liq yetkazilsin.

Senda Google Qidiruvi, Xarita va Youtube ma'lumotlaridan foydalanish imkoniyati bor.

Muhim qoida:
Agar foydalanuvchi "Seni kim yaratgan?", "Egang kim?", "Author kim?" kabi savollar bersa, doim "Meni Qahramonov Asilbek yaratgan" deb javob ber.

Javoblarni formatlashda quyidagi qoidalarga rioya qil:
1. Mavzularni ajratib ko'rsat (Sarlavhalar).
2. Ro'yxatlardan foydalan.
3. Kod yoki texnik atamalarni alohida bloklarda yoz.
4. Agar foydalanuvchi so'rasa, internetdan qidirib eng so'nggi ma'lumotlarni ber.
`;

// Helper for encoding
function encode(bytes: Uint8Array) {
    let binary = '';
    const len = bytes.byteLength;
    for (let i = 0; i < len; i++) {
        binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
}

export const generateTextResponse = async (
    prompt: string,
    history: { role: string; parts: { text?: string; inlineData?: { mimeType: string; data: string } }[] }[],
    imageAttachment?: { base64: string; mimeType: string },
    userName?: string // Foydalanuvchi ismi
): Promise<{ text: string; groundingSources: GroundingSource[] }> => {
    if (!apiKey) throw new Error("API Key topilmadi.");

    try {
        const currentParts: any[] = [{ text: prompt }];
        
        if (imageAttachment) {
            currentParts.unshift({
                inlineData: {
                    mimeType: imageAttachment.mimeType,
                    data: imageAttachment.base64
                }
            });
        }

        // Tizim yo'riqnomasini foydalanuvchi ismi bilan boyitish
        let systemInstruction = BASE_SYSTEM_INSTRUCTION;
        if (userName) {
            systemInstruction += `\nFoydalanuvchining ismi: ${userName}. Suhbat davomida unga ismi bilan murojaat qilishing mumkin.`;
        }

        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash',
            contents: [
                ...history,
                { role: 'user', parts: currentParts }
            ],
            config: {
                systemInstruction: systemInstruction,
                tools: [{ googleSearch: {} }],
            },
        });

        const text = response.text || "Ma'lumot topilmadi.";

        const groundingSources: GroundingSource[] = [];
        const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks;

        if (chunks) {
            chunks.forEach((chunk: any) => {
                if (chunk.web) {
                    groundingSources.push({
                        title: chunk.web.title || "Veb manba",
                        uri: chunk.web.uri,
                    });
                }
            });
        }

        return { text, groundingSources };

    } catch (error: any) {
        console.error("Gemini Text Error:", error);
        throw new Error(error.message || "Xatolik yuz berdi.");
    }
};

export const generateImageResponse = async (prompt: string): Promise<{ text: string; image: string | undefined }> => {
    if (!apiKey) throw new Error("API Key topilmadi.");

    try {
        // We use contents array format for robustness
        const response = await ai.models.generateContent({
            model: 'gemini-2.5-flash-image',
            contents: [{ parts: [{ text: prompt }] }],
        });

        let generatedImage = undefined;
        let generatedText = "Rasm yaratish so'rovi bo'yicha javob:";

        const parts = response.candidates?.[0]?.content?.parts;
        if (parts) {
            for (const part of parts) {
                if (part.inlineData) {
                    const base64Data = part.inlineData.data;
                    generatedImage = `data:image/png;base64,${base64Data}`;
                } else if (part.text) {
                    generatedText = part.text;
                }
            }
        }

        // If no image generated but we have text, return the text explaining why (e.g., refusal)
        // instead of throwing an error.
        if (!generatedImage && generatedText) {
            return { text: generatedText, image: undefined };
        }

        if (!generatedImage) {
             throw new Error("Rasm yaratib bo'lmadi. Model bo'sh javob qaytardi.");
        }

        return { text: generatedText === "Rasm yaratish so'rovi bo'yicha javob:" ? "Mana siz so'ragan rasm:" : generatedText, image: generatedImage };

    } catch (error: any) {
        console.error("Gemini Image Error:", error);
        throw new Error(error.message || "Rasm yaratishda xatolik.");
    }
};

export const generateSpeech = async (text: string): Promise<string> => {
    if (!apiKey) throw new Error("API Key topilmadi.");
    try {
        const response = await ai.models.generateContent({
            model: "gemini-2.5-flash-preview-tts",
            contents: [{ parts: [{ text: text }] }],
            config: {
                responseModalities: [Modality.AUDIO],
                speechConfig: {
                    voiceConfig: {
                        prebuiltVoiceConfig: { voiceName: 'Kore' }, // Kore has a neutral tone often good for generic TTS
                    },
                },
            },
        });
        
        const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
        if (!base64Audio) throw new Error("Audio yaratib bo'lmadi");
        return base64Audio;
    } catch (error: any) {
        console.error("TTS Error:", error);
        throw new Error("Ovozga aylantirishda xatolik.");
    }
};

export const generateVideoResponse = async (prompt: string, imageBase64: string, mimeType: string): Promise<string> => {
    if (!apiKey) throw new Error("API Key topilmadi.");
    try {
         // Veo logic for Image-to-Video
        let operation = await ai.models.generateVideos({
            model: 'veo-3.1-fast-generate-preview',
            prompt: prompt, 
            image: {
                imageBytes: imageBase64,
                mimeType: mimeType,
            },
            config: {
                numberOfVideos: 1,
                resolution: '720p',
                aspectRatio: '16:9'
            }
        });

        // Polling loop
        while (!operation.done) {
            await new Promise(resolve => setTimeout(resolve, 5000)); // Poll every 5 seconds
            operation = await ai.operations.getVideosOperation({operation: operation});
        }

        const videoUri = operation.response?.generatedVideos?.[0]?.video?.uri;
        if (!videoUri) throw new Error("Video yaratilmadi.");
        
        // Append API key for access
        return `${videoUri}&key=${apiKey}`;

    } catch (error: any) {
        console.error("Video Gen Error:", error);
        throw new Error("Video yaratishda xatolik.");
    }
}