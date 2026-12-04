import { ApiError } from "@deutschai/api-client";
import { errorMessage } from "@deutschai/ui/error-state";

/** What went wrong with a speaking request, in words that say what to do next. */
export function speechErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    switch (error.code) {
      case "speech_unavailable":
        return "Speech recognition isn't available right now, and your recording wasn't saved. Try again in a moment.";
      case "speech_unsupported_format":
      case "speech_unreadable":
        return "The recording couldn't be read. Record again in the app.";
      case "speech_too_short":
      case "speech_too_long":
      case "speech_too_large":
      case "speech_empty":
      case "speech_daily_limit":
      case "speech_consent_required":
        return error.message;
      case "ai_not_configured":
      case "ai_unavailable":
      case "ai_paused":
        return "The voice isn't available right now. Try again later.";
      case "ai_rate_limited":
      case "ai_daily_limit_reached":
        return error.message;
    }
  }
  return errorMessage(error);
}
