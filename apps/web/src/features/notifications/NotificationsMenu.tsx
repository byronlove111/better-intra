import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { formatDistanceToNow } from "date-fns"
import { fr } from "date-fns/locale"
import { Bell } from "lucide-react"
import { Link } from "react-router-dom"

import { EmptyState } from "@/components/EmptyState"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import type { AuthUser } from "@/features/auth/auth-api"
import {
  getNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  type Notification,
  type NotificationsResponse,
} from "@/features/dashboard/dashboard-api"
import { cn } from "@/lib/utils"

const notificationsQueryKey = ["notifications"] as const

const TYPE_LABEL: Record<Notification["type"], string> = {
  dm: "Message",
  follow: "Ami",
  event: "Événement",
  announcement: "Annonce",
}

type NotificationsMenuProps = {
  currentUser: AuthUser | undefined
}

function resolveNotificationUrl(url: string) {
  if (url.startsWith("/users/")) {
    return `/profile/${url.slice("/users/".length)}`
  }
  return url || "/dashboard"
}

function markItemRead(
  data: NotificationsResponse | undefined,
  notificationId: number,
): NotificationsResponse | undefined {
  if (!data) {
    return data
  }

  let didMark = false
  const items = data.items.map((item) => {
    if (item.id !== notificationId || item.read_at) {
      return item
    }
    didMark = true
    return { ...item, read_at: new Date().toISOString() }
  })

  return {
    items,
    unread_count: didMark ? Math.max(0, data.unread_count - 1) : data.unread_count,
  }
}

export function NotificationsMenu({ currentUser }: NotificationsMenuProps) {
  const queryClient = useQueryClient()
  const canFetch = currentUser?.is_intra_linked === true

  const notificationsRequest = useQuery({
    queryKey: notificationsQueryKey,
    queryFn: getNotifications,
    enabled: canFetch,
    refetchOnWindowFocus: true,
  })

  const markOne = useMutation({
    mutationFn: markNotificationRead,
    onMutate: async (notificationId) => {
      await queryClient.cancelQueries({ queryKey: notificationsQueryKey })
      const previous = queryClient.getQueryData<NotificationsResponse>(
        notificationsQueryKey,
      )
      queryClient.setQueryData<NotificationsResponse>(
        notificationsQueryKey,
        (current) => markItemRead(current, notificationId),
      )
      return { previous }
    },
    onError: (_error, _id, context) => {
      if (context?.previous) {
        queryClient.setQueryData(notificationsQueryKey, context.previous)
      }
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: notificationsQueryKey })
    },
  })

  const markAll = useMutation({
    mutationFn: markAllNotificationsRead,
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: notificationsQueryKey })
      const previous = queryClient.getQueryData<NotificationsResponse>(
        notificationsQueryKey,
      )
      queryClient.setQueryData<NotificationsResponse>(
        notificationsQueryKey,
        (current) => {
          if (!current) {
            return current
          }
          const now = new Date().toISOString()
          return {
            items: current.items.map((item) =>
              item.read_at ? item : { ...item, read_at: now },
            ),
            unread_count: 0,
          }
        },
      )
      return { previous }
    },
    onError: (_error, _vars, context) => {
      if (context?.previous) {
        queryClient.setQueryData(notificationsQueryKey, context.previous)
      }
    },
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: notificationsQueryKey })
    },
  })

  const payload = canFetch ? notificationsRequest.data : undefined
  const notifications = payload?.items ?? []
  const unreadCount = payload?.unread_count ?? 0

  let emptyTitle: string | null = null
  let emptyDescription: string | undefined

  if (currentUser?.is_intra_linked !== true) {
    emptyTitle = "Compte 42 requis"
    emptyDescription = "Lie ton compte 42 pour recevoir des notifications."
  } else if (notificationsRequest.isPending) {
    emptyTitle = "Chargement…"
    emptyDescription = "Récupération des notifications."
  } else if (notificationsRequest.isError) {
    emptyTitle = "Indisponible"
    emptyDescription = "Les notifications sont temporairement indisponibles."
  } else if (notifications.length === 0) {
    emptyTitle = "Aucune notification"
    emptyDescription = "Aucune notification récente."
  }

  const showBadge = canFetch && unreadCount > 0

  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger
        render={<Button variant="ghost" size="icon" className="relative" />}
      >
        <Bell />
        {showBadge ? (
          <span
            aria-hidden
            className="absolute top-1.5 right-1.5 size-2 rounded-full bg-primary ring-2 ring-background"
          />
        ) : null}
        <span className="sr-only">
          {showBadge
            ? `${unreadCount} notification${unreadCount > 1 ? "s" : ""} non lue${unreadCount > 1 ? "s" : ""}`
            : "Ouvrir les notifications"}
        </span>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-80">
        <DropdownMenuGroup>
          <DropdownMenuLabel>Notifications</DropdownMenuLabel>
          {canFetch && unreadCount > 0 ? (
            <DropdownMenuItem
              disabled={markAll.isPending}
              onClick={() => {
                markAll.mutate()
              }}
            >
              Tout marquer comme lu
            </DropdownMenuItem>
          ) : null}
          {emptyTitle ? (
            <div className="px-1 pb-1">
              <EmptyState
                className="py-6"
                icon={Bell}
                title={emptyTitle}
                description={emptyDescription}
              />
            </div>
          ) : (
            notifications.map((notification) => {
              const createdAt = new Date(notification.created_at)
              const when = Number.isNaN(createdAt.getTime())
                ? null
                : formatDistanceToNow(createdAt, {
                    addSuffix: true,
                    locale: fr,
                  })
              const typeLabel = TYPE_LABEL[notification.type] ?? "Notification"
              const isUnread = notification.read_at == null

              return (
                <DropdownMenuItem
                  key={notification.id}
                  className={cn("items-start py-2", !isUnread && "opacity-70")}
                  render={
                    <Link
                      to={resolveNotificationUrl(notification.url)}
                      onClick={() => {
                        if (isUnread) {
                          markOne.mutate(notification.id)
                        }
                      }}
                    />
                  }
                >
                  {isUnread ? (
                    <span
                      aria-hidden
                      className="mt-1.5 size-1.5 shrink-0 rounded-full bg-primary"
                    />
                  ) : (
                    <span aria-hidden className="mt-1.5 size-1.5 shrink-0" />
                  )}
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="text-xs text-muted-foreground">
                      {typeLabel}
                      {when ? ` · ${when}` : null}
                    </span>
                    <span className={cn("whitespace-normal", isUnread && "font-medium")}>
                      {notification.body}
                    </span>
                  </span>
                </DropdownMenuItem>
              )
            })
          )}
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
