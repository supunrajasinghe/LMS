import { z } from "zod";
import { MAX_OPTIONS } from "./constants";
import { MAX_WRITTEN_LENGTH } from "./sheet";

/** One answer as the browser or the app sends it. */
export const answerSchema = z.object({ selected: z.array(z.number().int()).max(MAX_OPTIONS), text: z.string().max(MAX_WRITTEN_LENGTH) });
