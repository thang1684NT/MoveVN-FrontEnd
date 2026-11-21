export const notificationCategories = ["booking", "payment", "support", "dispute", "availability", "system"] as const;
export type NotificationCategory = typeof notificationCategories[number];

export type NotificationItem = {
  id: number;
  type: string;
  category?: NotificationCategory;
  title: string;
  body: string;
  dataJson?: string | null;
  channel: string;
  isRead: boolean;
  readAt?: string | null;
  sentAt?: string | null;
  createdAt: string;
};

export type NotificationUnreadCountResponse = {
  unreadCount: number;
};

export type MarkAllNotificationsReadResponse = {
  updatedCount: number;
};

export type NotificationCreatedPayload = {
  notification: NotificationItem;
  unreadCount: number;
};

export type NotificationUnreadCountPayload = {
  unreadCount: number;
};
