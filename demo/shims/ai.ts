import type * as ai from "@/lib/ai";

/** The demo has no key and never talks to a model: answers are quoted from the approved pages and photos go to the instructor. */
export const aiEnabled = () => false;
const none = async () => null;
export const aiTutorAnswer: typeof ai.aiTutorAnswer = none;
export const aiReadBoardPhoto: typeof ai.aiReadBoardPhoto = none;
