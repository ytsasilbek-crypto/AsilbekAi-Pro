export enum MessageRole {
  User = 'user',
  Model = 'model',
  System = 'system'
}

export interface GroundingSource {
  title: string;
  uri: string;
}

export interface Message {
  id: string;
  role: MessageRole;
  content: string;
  image?: string; // Base64 string for generated or user uploaded images
  videoUrl?: string; // URL for generated videos
  audioData?: string; // Base64 audio for TTS
  timestamp: Date;
  isError?: boolean;
  groundingSources?: GroundingSource[];
}

export interface ChatState {
  messages: Message[];
  isLoading: boolean;
  isSettingsOpen: boolean; // New state for settings menu
}

export interface Attachment {
  file: File;
  previewUrl: string;
  base64: string;
  mimeType: string;
}

export interface ChatSession {
  id: string;
  title: string;
  messages: Message[];
  timestamp: Date;
}