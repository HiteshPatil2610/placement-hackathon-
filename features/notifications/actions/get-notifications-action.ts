"use server";

import { logSafeError, safeClientError } from "@/lib/security/safe-errors";

import { getNotifications } from "../queries/get-notifications";
import { getNotificationsSchema } from "../schemas/notification";
import { AuthenticationError, AuthorizationError, requireAuth } from "@/lib/auth";
import { limitAction, RateLimitError } from "@/lib/security/rate-limit";

/**
 * Server action to fetch notifications for authenticated user
 * 
 * @param input - Query parameters with pagination and filters
 * @returns Paginated notification results or error
 */
export async function getNotificationsAction(input: {
  page?: number;
  pageSize?: number;
  isRead?: boolean;
}) {
  try {
    // Authorization: Authenticated user only
    const user = await requireAuth();
    await limitAction("notificationPoll", user.id);

    // Parse and validate input
    const parsedInput = {
      page: input.page || 1,
      pageSize: input.pageSize || 25,
      isRead: input.isRead,
    };

    // Validate input
    const validated = getNotificationsSchema.parse(parsedInput);

    // Fetch notifications
    const result = await getNotifications(user.id, validated);

    return {
      success: true,
      data: result,
    };
  } catch (error) {
    if (error instanceof RateLimitError) return { success: false, error: safeClientError(error).message };
    logSafeError("Failed to fetch notifications:", error);

    // Recognised by type rather than by the words in a message.
    if (error instanceof AuthenticationError || error instanceof AuthorizationError) {
      return {
        success: false,
        error: "You must be signed in to view notifications.",
      };
    }

    return {
      success: false,
      error: "Failed to load notifications. Please try again.",
    };
  }
}
