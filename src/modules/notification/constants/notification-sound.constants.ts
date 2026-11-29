/**
 * Notification Sound & Channel Configuration Constants
 *
 * Defines the sound identifiers, channel IDs, APNs (iOS) file mappings,
 * and FCM payload keys for push notifications.
 *
 * HOW CUSTOM SOUNDS WORK:
 * - Android:
 *     - Uses notification channels (e.g. "new_paid_orders_v1").
 *     - Sound is resolved from Android app raw resources (res/raw/<sound_name>).
 *     - Android FCM expects the sound name WITHOUT file extension (e.g. "order_alert").
 *     - Priority is set to "high".
 *
 * - iOS (APNs):
 *     - Sound file must exist in the iOS app main bundle.
 *     - APNs payload (aps.sound) REQUIRES the file name WITH extension (e.g. "order_alert.wav").
 *     - "apns-priority" header is set to "10" for immediate delivery.
 *
 * - Flutter / App Client Payload (data object):
 *     - Both `sound` and `channelId` are mirrored into FCM `data` so background/foreground
 *       handlers (e.g. Notifee or Flutter Local Notifications) can play the custom sound.
 */

// 1. Available sound identifiers (base sound keys)
export const NOTIFICATION_SOUNDS = {
    DEFAULT: "default",
    ORDER_ALERT: "order_alert",
    ORDER_ALERT_V2: "order_alert_sound_v2",
} as const;

export type NotificationSound =
    | (typeof NOTIFICATION_SOUNDS)[keyof typeof NOTIFICATION_SOUNDS]
    | (string & {});

// 2. Android Notification Channels
// Android 8.0+ binds sound to the notification channel.
// Each custom sound requires its own channel ID so Android doesn't reuse an existing channel's sound.
export const NOTIFICATION_CHANNELS = {
    DEFAULT: "default",
    ORDER_ALERT: "new_paid_orders_v1",
    ORDER_ALERT_V2: "new_paid_orders_v2",
} as const;

export type NotificationChannel =
    | (typeof NOTIFICATION_CHANNELS)[keyof typeof NOTIFICATION_CHANNELS]
    | (string & {});

// Sound identifier to Android Notification Channel mapping
export const SOUND_TO_CHANNEL_MAP: Record<string, string> = {
    [NOTIFICATION_SOUNDS.DEFAULT]: NOTIFICATION_CHANNELS.DEFAULT,
    [NOTIFICATION_SOUNDS.ORDER_ALERT]: NOTIFICATION_CHANNELS.ORDER_ALERT,
    [NOTIFICATION_SOUNDS.ORDER_ALERT_V2]: NOTIFICATION_CHANNELS.ORDER_ALERT_V2,
    "order_alert.wav": NOTIFICATION_CHANNELS.ORDER_ALERT,
    "order_alert.mpeg": NOTIFICATION_CHANNELS.ORDER_ALERT,
    "order_alert_sound_v2.wav": NOTIFICATION_CHANNELS.ORDER_ALERT_V2,
    "order_alert_sound_v2.mpeg": NOTIFICATION_CHANNELS.ORDER_ALERT_V2,
};

// 3. iOS APNs sound file mappings (supports both .wav and .mpeg formats)
export const APNS_SOUND_FILES: Record<string, string> = {
    [NOTIFICATION_SOUNDS.DEFAULT]: "default",
    [NOTIFICATION_SOUNDS.ORDER_ALERT]: "order_alert.wav",
    [NOTIFICATION_SOUNDS.ORDER_ALERT_V2]: "order_alert_sound_v2.mpeg",
    "order_alert.wav": "order_alert.wav",
    "order_alert.mpeg": "order_alert.mpeg",
    "order_alert_sound_v2.wav": "order_alert_sound_v2.wav",
    "order_alert_sound_v2.mpeg": "order_alert_sound_v2.mpeg",
};

// Available order alert sounds that vendors can select in their preferences
export const AVAILABLE_ORDER_SOUNDS = [
    {
        id: NOTIFICATION_SOUNDS.ORDER_ALERT,
        key: NOTIFICATION_SOUNDS.ORDER_ALERT,
        name: "Order Alert (Classic)",
        sound: NOTIFICATION_SOUNDS.ORDER_ALERT,
        channelId: NOTIFICATION_CHANNELS.ORDER_ALERT,
        apnsSound: "order_alert.wav",
        supportedFormats: ["wav", "mpeg"],
    },
    {
        id: NOTIFICATION_SOUNDS.ORDER_ALERT_V2,
        key: NOTIFICATION_SOUNDS.ORDER_ALERT_V2,
        name: "Order Alert V2",
        sound: NOTIFICATION_SOUNDS.ORDER_ALERT_V2,
        channelId: NOTIFICATION_CHANNELS.ORDER_ALERT_V2,
        apnsSound: "order_alert_sound_v2.mpeg",
        supportedFormats: ["mpeg", "wav"],
    },
] as const;

export const ORDER_ALERT_SOUNDS_SET = new Set<string>([
    NOTIFICATION_SOUNDS.ORDER_ALERT,
    NOTIFICATION_SOUNDS.ORDER_ALERT_V2,
    "order_alert.wav",
    "order_alert.mpeg",
    "order_alert_sound_v2.wav",
    "order_alert_sound_v2.mpeg",
]);

// 4. Notification event types that require the high-priority order alert sound & channel
export const ORDER_ALERT_NOTIFICATION_TYPES = [
    "DRIVER_NEW_PAID_ORDER",
    "DRIVER_NEW_MANUAL_DELIVERY",
    "MANUAL_DELIVERY_ASSIGNED",
    "NEW_DELIVERY_ORDER_AVAILABLE",
    "NEW_VENDOR_ORDER",
    "VENDOR_NEW_ORDER",
    "VENDOR_ORDER",
    "VENDOR_ORDER_STATUS_UPDATED",
    "MANUAL_DELIVERY_STATUS_UPDATED",
] as const;

export const ORDER_ALERT_TYPES_SET = new Set<string>(ORDER_ALERT_NOTIFICATION_TYPES);

export type OrderAlertNotificationType =
    (typeof ORDER_ALERT_NOTIFICATION_TYPES)[number];

// 5. Common FCM / Push Notification Payload Keys
export const NOTIFICATION_PAYLOAD_KEYS = {
    CLICK_ACTION: "click_action",
    SOUND: "sound",
    CHANNEL_ID: "channelId",
    TYPE: "type",
    SCREEN: "screen",
    IMAGE_URL: "imageUrl",
    ORDER_ID: "orderId",
    PARENT_ORDER_ID: "parentOrderId",
    VENDOR_ORDER_ID: "vendorOrderId",
    DELIVERY_ID: "deliveryId",
} as const;

// 6. Common Notification Click Actions
export const NOTIFICATION_CLICK_ACTIONS = {
    FLUTTER: "FLUTTER_NOTIFICATION_CLICK",
} as const;

// 7. Notification Priority Headers
export const NOTIFICATION_PRIORITY = {
    ANDROID_HIGH: "high",
    APNS_HIGH: "10",
} as const;

// 8. Result interface for resolved sound & channel
export interface ResolvedPushSoundAndChannel {
    isOrderAlert: boolean;
    sound: string;
    channelId: string;
    apnsSound: string;
}

/**
 * Resolves the appropriate sound file name for iOS APNs payload.
 * If mapping exists in APNS_SOUND_FILES (e.g. order_alert -> order_alert.wav),
 * returns that mapped file; otherwise preserves the sound value as-is.
 */
export const resolveApnsSound = (sound: string): string => {
    if (!sound) {
        return NOTIFICATION_SOUNDS.DEFAULT;
    }

    if (APNS_SOUND_FILES[sound]) {
        return APNS_SOUND_FILES[sound];
    }

    return sound;
};

/**
 * Helper to ensure a custom sound name has a valid audio file extension for iOS APNs
 * (e.g. "urgent_bell" -> "urgent_bell.wav").
 */
export const formatApnsSoundFile = (sound: string, defaultExt: "wav" | "mp3" | "aiff" | "mpeg" = "wav"): string => {
    if (!sound || sound === NOTIFICATION_SOUNDS.DEFAULT) {
        return NOTIFICATION_SOUNDS.DEFAULT;
    }

    if (APNS_SOUND_FILES[sound]) {
        return APNS_SOUND_FILES[sound];
    }

    return sound.includes(".") ? sound : `${sound}.${defaultExt}`;
};

/**
 * Strips supported audio file extensions (.wav, .mpeg, .mp3, etc.)
 * to get the clean Android raw resource name.
 */
export const stripAudioExtension = (sound: string): string => {
    return sound.replace(/\.(wav|mpeg|mp3|aiff|caf|m4a)$/i, "");
};

/**
 * Determines whether a given notification payload is an order alert,
 * and resolves the matching Android sound, Android channelId, and iOS apnsSound.
 * Supports both .mpeg and .wav formats seamlessly across platforms.
 */
export const resolvePushSoundAndChannel = (
    data?: Record<string, any>
): ResolvedPushSoundAndChannel => {
    const notificationType = data?.type;
    const rawSound = data?.sound ? String(data.sound) : undefined;
    const cleanSound = rawSound ? stripAudioExtension(rawSound) : undefined;

    const isOrderAlert = Boolean(
        (notificationType && ORDER_ALERT_TYPES_SET.has(notificationType)) ||
        (rawSound && ORDER_ALERT_SOUNDS_SET.has(rawSound)) ||
        (cleanSound && ORDER_ALERT_SOUNDS_SET.has(cleanSound)) ||
        data?.channelId === NOTIFICATION_CHANNELS.ORDER_ALERT ||
        data?.channelId === NOTIFICATION_CHANNELS.ORDER_ALERT_V2 ||
        (typeof notificationType === "string" &&
            (notificationType.includes("ORDER") || notificationType.includes("MANUAL_DELIVERY")) &&
            !notificationType.includes("ADMIN"))
    );

    const sound =
        cleanSound && cleanSound !== NOTIFICATION_SOUNDS.DEFAULT
            ? cleanSound
            : isOrderAlert
            ? NOTIFICATION_SOUNDS.ORDER_ALERT
            : NOTIFICATION_SOUNDS.DEFAULT;

    const channelId =
        data?.channelId && data.channelId !== NOTIFICATION_CHANNELS.DEFAULT
            ? String(data.channelId)
            : SOUND_TO_CHANNEL_MAP[sound]
            ? SOUND_TO_CHANNEL_MAP[sound]
            : isOrderAlert
            ? NOTIFICATION_CHANNELS.ORDER_ALERT
            : NOTIFICATION_CHANNELS.DEFAULT;

    // Honor explicit apnsSound if provided; else if rawSound had .wav or .mpeg, preserve it;
    // else resolve from APNS_SOUND_FILES.
    const apnsSound =
        data?.apnsSound && data.apnsSound !== NOTIFICATION_SOUNDS.DEFAULT
            ? String(data.apnsSound)
            : rawSound && (rawSound.endsWith(".wav") || rawSound.endsWith(".mpeg") || rawSound.endsWith(".mp3"))
            ? rawSound
            : resolveApnsSound(sound);

    return {
        isOrderAlert,
        sound,
        channelId,
        apnsSound,
    };
};
