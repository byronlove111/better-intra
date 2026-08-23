import type { PresencePeer } from "@/features/realtime/presence-types";
import { apiRequest } from "@/lib/api";

export type OnlineFriend = PresencePeer;

export type AgendaEvent = {
  id: string;
  title: string;
  location: string | null;
  begin_at: string | null;
  source: "intra" | "betterintra";
};

type AgendaResponse = {
  items: AgendaEvent[];
};

export type Notification = {
  id: number;
  type: "dm" | "follow" | "event" | "announcement";
  body: string;
  url: string;
  created_at: string;
  read_at: string | null;
};

export type NotificationsResponse = {
  items: Notification[];
  unread_count: number;
};

export async function getNotifications() {
  return apiRequest<NotificationsResponse>("/notifications?limit=20");
}

export function markNotificationRead(notificationId: number) {
  return apiRequest<Notification>(`/notifications/${notificationId}/read`, {
    method: "POST",
  });
}

export function markAllNotificationsRead() {
  return apiRequest<{ updated: number }>("/notifications/read-all", {
    method: "POST",
  });
}

export type IntraEvaluationFeedback = {
  from_login: string | null;
  rating: number | null;
  comment: string | null;
};

export type IntraEvaluation = {
  id: number;
  role: "corrector" | "corrected";
  begin_at: string | null;
  final_mark: number | null;
  comment: string | null;
  project_name: string | null;
  corrector_login: string | null;
  corrected_logins: string[];
  feedbacks: IntraEvaluationFeedback[];
};

type EvaluationsResponse = {
  items: IntraEvaluation[];
  meta: {
    page: number;
    page_size: number;
    total: number | null;
  };
};

type PresenceResponse = {
  online: OnlineFriend[];
};

export async function getDashboardEvents() {
  const now = new Date();
  const dayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const dayEnd = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const search = new URLSearchParams({
    begin_at: dayStart.toISOString(),
    end_at: dayEnd.toISOString(),
    limit: "50",
  });

  const response = await apiRequest<AgendaResponse>(
    `/events?${search.toString()}`,
    { trafficClass: "intra" },
  );
  return response.items;
}

export async function getDashboardEvaluations() {
  const response = await getEvaluationsPage(1, 30);

  return response.items
    .filter((evaluation) => {
      if (!evaluation.begin_at) return false;

      const isUpcoming = new Date(evaluation.begin_at).getTime() >= Date.now();

      return isUpcoming || isCorrectionToFinalize(evaluation);
    })
    .sort(
      (first, second) =>
        new Date(first.begin_at!).getTime() -
        new Date(second.begin_at!).getTime(),
    )
    .slice(0, 5);
}

export function isCorrectionToFinalize(evaluation: IntraEvaluation) {
  if (
    evaluation.role !== "corrector" ||
    evaluation.comment?.trim() ||
    !evaluation.begin_at
  ) {
    return false;
  }

  const ageMs = Date.now() - new Date(evaluation.begin_at).getTime();
  const maxAgeMs = 7 * 24 * 60 * 60 * 1000;
  return ageMs >= 0 && ageMs <= maxAgeMs;
}

export async function getEvaluationsPage(
  page: number,
  pageSize: number,
  role: "all" | "corrector" | "corrected" = "all",
) {
  return apiRequest<EvaluationsResponse>(
    `/me/intra/evaluations?role=${role}&page=${page}&page_size=${pageSize}`,
    { trafficClass: "intra" },
  );
}

export async function getDashboardOnlineFriends() {
  const response = await apiRequest<PresenceResponse>("/presence");
  return response.online;
}
