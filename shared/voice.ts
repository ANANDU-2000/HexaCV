/** Answering by speaking: what may be asked, and how long one answer is. */
export const VOICE_SECONDS = 20;
export const VOICE_RATE = 16_000;
/** Spoken answers one person can give in a day. */
export const VOICE_PER_DAY = 60;

/** The questions, as the listener is told them. Only these are accepted. */
export const VOICE_ASKS = {
  tell: "What should change? Write it as one short sentence in English, like: I learned React. Translate it if it is in another language.",
  skills: "Which skills do you have? Separate them with commas.",
  roles: "Which jobs do you want? Separate the job names with commas.",
  cities: "Which Indian cities can you work in? Separate them with commas.",
  phone: "What is your phone number? Write digits only, with no spaces.",
  city: "Which city do you live in?",
  state: "Which state do you live in?",
  country: "Which country do you live in?",
  experience: "How many years have you worked full time? Write only the number.",
  expectedCtc: "What yearly pay do you want? Write it in lakhs, like 6 LPA.",
  noticePeriod: "How soon can you join? Write it like Immediately, or 30 days.",
  address: "What is your home address, without the city?",
  pin: "What is your PIN code? Write digits only.",
  pastCompanies: "Which companies did you work for that are not in your CV? Separate them with commas. Write None if there are none.",
} as const;

export type VoiceAsk = keyof typeof VOICE_ASKS;
