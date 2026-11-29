import { getMessaging } from "firebase-admin/messaging";

import type {
    SaveFirebaseTokenDTO,
    SendPushNotificationDTO,
} from "../interfaces/firebasetoken.interface.js";

import { FirebaseTokenRepository } from "../repositories/firebasetoken.repository.js";

import {
    sendFirebaseNotificationToMultipleTokens,
    sendFirebaseNotificationToToken,
} from "../utils/firebasepush.util.js";
import {
    resolvePushSoundAndChannel,
    SOUND_TO_CHANNEL_MAP,
    NOTIFICATION_CLICK_ACTIONS,
} from "../constants/notification-sound.constants.js";

import { UserModel } from "../../user/models/user.model.js";
import { UserPreferenceModel } from "../../userpreference/models/userpreference.model.js";
import { USER_PREFERENCES } from "../../userpreference/constants/userpreference.constants.js";

export class FirebaseTokenService {
    private firebaseTokenRepository: FirebaseTokenRepository;

    constructor() {
        this.firebaseTokenRepository = new FirebaseTokenRepository();
    }

    async saveToken(userId: string, data: SaveFirebaseTokenDTO) {
        if (!data.token) {
            throw new Error("Firebase token is required");
        }

        if (!data.platform) {
            throw new Error("Platform is required");
        }

        if (!["android", "ios", "web"].includes(data.platform)) {
            throw new Error("Invalid platform");
        }

        const tokenDoc =
            await this.firebaseTokenRepository.saveOrUpdateToken(
                userId,
                data
            );

        return tokenDoc;
    }

    async getMyTokens(userId: string) {
        const tokens =
            await this.firebaseTokenRepository.findAllTokensByUserId(
                userId
            );

        return {
            total: tokens.length,
            active: tokens.filter(item => item.isActive).length,
            tokens,
        };
    }

    async removeToken(userId: string, token: string) {
        if (!token) {
            throw new Error("Firebase token is required");
        }

        return await this.firebaseTokenRepository.deleteToken(
            userId,
            token
        );
    }

    async deactivateToken(userId: string, token: string) {
        if (!token) {
            throw new Error("Firebase token is required");
        }

        return await this.firebaseTokenRepository.deactivateToken(
            userId,
            token
        );
    }

    async deactivateAllUserTokens(userId: string) {
        return await this.firebaseTokenRepository.deactivateAllUserTokens(
            userId
        );
    }

    async sendNotificationToUser(data: SendPushNotificationDTO) {
        if (!data.userId) {
            throw new Error("User ID is required");
        }

        if (!data.title) {
            throw new Error("Notification title is required");
        }

        if (!data.body) {
            throw new Error("Notification body is required");
        }

        let notificationData: Record<string, any> = { ...(data.data || {}) };

        const user = await UserModel.findById(data.userId).select("role roles");

        if (user) {
            const isVendor =
                user.role === "vendor" ||
                (Array.isArray(user.roles) && user.roles.includes("vendor"));
            const isDriver =
                user.role === "driver" ||
                (Array.isArray(user.roles) && user.roles.includes("driver"));

            if (isVendor || isDriver) {
                const preferenceKey = isVendor
                    ? (typeof USER_PREFERENCES.VENDOR_ORDER_NOTIFICATIONS === "object"
                        ? USER_PREFERENCES.VENDOR_ORDER_NOTIFICATIONS.key
                        : USER_PREFERENCES.VENDOR_ORDER_NOTIFICATIONS)
                    : (typeof USER_PREFERENCES.DRIVER_ORDER_NOTIFICATIONS === "object"
                        ? USER_PREFERENCES.DRIVER_ORDER_NOTIFICATIONS.key
                        : USER_PREFERENCES.DRIVER_ORDER_NOTIFICATIONS);

                const soundPreferenceKey = isVendor
                    ? (typeof USER_PREFERENCES.VENDOR_ORDER_NOTIFICATION_SOUND === "object"
                        ? USER_PREFERENCES.VENDOR_ORDER_NOTIFICATION_SOUND.key
                        : USER_PREFERENCES.VENDOR_ORDER_NOTIFICATION_SOUND)
                    : (typeof USER_PREFERENCES.DRIVER_ORDER_NOTIFICATION_SOUND === "object"
                        ? USER_PREFERENCES.DRIVER_ORDER_NOTIFICATION_SOUND.key
                        : USER_PREFERENCES.DRIVER_ORDER_NOTIFICATION_SOUND);

                const userPref = await UserPreferenceModel.findOne({ user: data.userId });

                if (userPref && userPref.values) {
                    const prefValue =
                        userPref.values instanceof Map
                            ? userPref.values.get(preferenceKey)
                            : (userPref.values as any)[preferenceKey];

                    if (prefValue === false) {
                        return {
                            success: false,
                            message: `Notification skipped: ${isVendor ? "Vendor" : "Driver"} has disabled order notifications in preferences`,
                            result: null,
                        };
                    }

                    // Check if this notification is an order alert and if user has a custom sound preference
                    const preferredSound =
                        userPref.values instanceof Map
                            ? userPref.values.get(soundPreferenceKey)
                            : (userPref.values as any)[soundPreferenceKey];

                    if (preferredSound) {
                        const { isOrderAlert } = resolvePushSoundAndChannel(notificationData);
                        if (isOrderAlert) {
                            notificationData.sound = preferredSound;
                            if (SOUND_TO_CHANNEL_MAP[preferredSound]) {
                                notificationData.channelId = SOUND_TO_CHANNEL_MAP[preferredSound];
                            }
                        }
                    }
                }
            }
        }

        const tokenDocs =
            await this.firebaseTokenRepository.findActiveTokensByUserId(
                data.userId
            );

        console.log(data.userId);

        const tokens = [
            ...new Set(
                tokenDocs
                    .map(item => item.token)
                    .filter(Boolean)
            ),
        ];

        if (!tokens.length) {
            return {
                success: false,
                message: "No active Firebase token found for this user",
                result: null,
            };
        }

        const result = await sendFirebaseNotificationToMultipleTokens({
                tokens,
                title: data.title,
                body: data.body,
                data: this.sanitizeNotificationData(notificationData),
            });

        return {
            success: true,
            message: "Notification sent successfully",
            totalUsers: 1,
            totalTokens: tokens.length,
            result,
        };
    }

    async sendNotificationToUsers({
        userIds,
        title,
        body,
        data = {},
    }: {
        userIds: string[];
        title: string;
        body: string;
        data?: Record<string, any>;
    }) {
        if (!userIds || !Array.isArray(userIds) || userIds.length === 0) {
            throw new Error("User IDs are required");
        }

        if (!title) {
            throw new Error("Notification title is required");
        }

        if (!body) {
            throw new Error("Notification body is required");
        }

        const uniqueUserIds = [
            ...new Set(
                userIds
                    .map(item => item?.toString?.())
                    .filter(Boolean)
            ),
        ];

        const allTokens: string[] = [];

        for (const userId of uniqueUserIds) {
            const tokenDocs =
                await this.firebaseTokenRepository.findActiveTokensByUserId(
                    userId
                );

            const userTokens = tokenDocs
                .map(item => item.token)
                .filter(Boolean);

            allTokens.push(...userTokens);
        }

        const uniqueTokens = [
            ...new Set(
                allTokens
                    .map(item => item?.toString?.())
                    .filter(Boolean)
            ),
        ];

        if (!uniqueTokens.length) {
            return {
                success: false,
                message: "No active Firebase tokens found for these users",
                totalUsers: uniqueUserIds.length,
                totalTokens: 0,
                result: null,
            };
        }

        const result =
            await sendFirebaseNotificationToMultipleTokens({
                tokens: uniqueTokens,
                title,
                body,
                data: this.sanitizeNotificationData(data),
            });

        return {
            success: true,
            message: "Notifications sent successfully",
            totalUsers: uniqueUserIds.length,
            totalTokens: uniqueTokens.length,
            result,
        };
    }

    async sendNotificationToRole({
        role,
        title,
        body,
        data = {},
    }: {
        role: string;
        title: any;
        body: string;
        data?: Record<string, any>;
    }) {
        if (!role) {
            throw new Error("Role is required");
        }

        if (!title) {
            throw new Error("Notification title is required");
        }

        if (!body) {
            throw new Error("Notification body is required");
        }

        const users = await this.findActiveUsersByRole(role);

        const userIds = users
            .map((item: any) => item?._id?.toString?.())
            .filter(Boolean);

        if (!userIds.length) {
            return {
                success: false,
                message: `No active users found for role: ${role}`,
                totalUsers: 0,
                totalTokens: 0,
                result: null,
            };
        }

        return await this.sendNotificationToUsers({
            userIds,
            title,
            body,
            data,
        });
    }

    /**
     * Sends a DATA-ONLY high-priority push.
     *
     * Use this for driver paid-order alerts so the Driver app can display
     * the notification with Notifee and its custom Android channel sound.
     */
    async sendDataNotificationToRole({
        role,
        title,
        body,
        data = {},
    }: {
        role: string;
        title: string;
        body: string;
        data?: Record<string, any>;
    }) {
        if (!role) {
            throw new Error("Role is required");
        }

        if (!title) {
            throw new Error("Notification title is required");
        }

        if (!body) {
            throw new Error("Notification body is required");
        }

        const users = await this.findActiveUsersByRole(role);

        const userIds = users
            .map((item: any) => item?._id?.toString?.())
            .filter(Boolean);

        if (!userIds.length) {
            return {
                success: false,
                message: `No active users found for role: ${role}`,
                totalUsers: 0,
                totalTokens: 0,
                result: null,
            };
        }

        const eligibleUserIds: string[] = [];

        let targetPrefKey: string | null = null;

        if (role === "vendor") {
            targetPrefKey =
                typeof USER_PREFERENCES.VENDOR_ORDER_NOTIFICATIONS === "object"
                    ? USER_PREFERENCES.VENDOR_ORDER_NOTIFICATIONS.key
                    : USER_PREFERENCES.VENDOR_ORDER_NOTIFICATIONS;
        } else if (role === "driver") {
            targetPrefKey =
                typeof USER_PREFERENCES.DRIVER_ORDER_NOTIFICATIONS === "object"
                    ? USER_PREFERENCES.DRIVER_ORDER_NOTIFICATIONS.key
                    : USER_PREFERENCES.DRIVER_ORDER_NOTIFICATIONS;
        }

        if (targetPrefKey) {
            const preferencesDocs = await UserPreferenceModel.find({
                user: { $in: userIds },
            });

            const prefMap = new Map<string, any>();
            for (const doc of preferencesDocs) {
                const userIdStr = doc.user.toString();
                const prefVal =
                    doc.values instanceof Map
                        ? doc.values.get(targetPrefKey)
                        : (doc.values as Record<string, any>)?.[targetPrefKey];

                prefMap.set(userIdStr, prefVal);
            }

            for (const userId of userIds) {
                const hasDisabled = prefMap.get(userId) === false;
                if (!hasDisabled) {
                    eligibleUserIds.push(userId);
                }
            }
        } else {
            eligibleUserIds.push(...userIds);
        }

        if (!eligibleUserIds.length) {
            return {
                success: false,
                message: `All users with role "${role}" have disabled order notifications in preferences`,
                totalUsers: userIds.length,
                totalTokens: 0,
                result: null,
            };
        }

        const allTokens: string[] = [];

        for (const userId of eligibleUserIds) {
            const tokenDocs =
                await this.firebaseTokenRepository.findActiveTokensByUserId(
                    userId
                );

            allTokens.push(
                ...tokenDocs
                    .map(item => item.token)
                    .filter(Boolean)
            );
        }

        const uniqueTokens = [
            ...new Set(
                allTokens
                    .map(token => token?.toString?.())
                    .filter(Boolean)
            ),
        ];

        if (!uniqueTokens.length) {
            return {
                success: false,
                message: `No active Firebase tokens found for role: ${role}`,
                totalUsers: eligibleUserIds.length,
                totalTokens: 0,
                result: null,
            };
        }

        const { sound, channelId, apnsSound } = resolvePushSoundAndChannel({
            sound: "order_alert",
            channelId: "new_paid_orders_v1",
            ...data,
        });

        const notificationData = this.sanitizeNotificationData({
            sound,
            channelId,
            ...data,
            title,
            body,
        });

        const batchSize = 500;

        let successCount = 0;
        let failureCount = 0;
        const responses: any[] = [];

        for (
            let index = 0;
            index < uniqueTokens.length;
            index += batchSize
        ) {
            const tokens = uniqueTokens.slice(
                index,
                index + batchSize
            );

            const result = await getMessaging().sendEachForMulticast({
                tokens,

                notification: {
                    title,
                    body,
                },

                data: notificationData,

                android: {
                    priority: "high",
                    notification: {
                        channelId,
                        sound,
                    },
                },

                apns: {
                    headers: {
                        "apns-priority": "10",
                    },
                    payload: {
                        aps: {
                            alert: {
                                title,
                                body,
                            },
                            sound: apnsSound,
                            contentAvailable: true,
                        },
                    },
                },
            });

            successCount += result.successCount;
            failureCount += result.failureCount;
            responses.push(result);
        }

        return {
            success: successCount > 0,
            message: "Data notification processing completed",
            totalUsers: eligibleUserIds.length,
            totalTokens: uniqueTokens.length,
            successCount,
            failureCount,
            result: responses,
        };
    }

    async sendNotificationToToken({
        token,
        title,
        body,
        data = {},
    }: {
        token: string;
        title: string;
        body: string;
        data?: Record<string, any>;
    }) {
        if (!token) {
            throw new Error("Firebase token is required");
        }

        if (!title) {
            throw new Error("Notification title is required");
        }

        if (!body) {
            throw new Error("Notification body is required");
        }

        const result = await sendFirebaseNotificationToToken({
            token,
            title,
            body,
            data: this.sanitizeNotificationData(data),
        });

        return result;
    }

    /**
     * Sends a test order alert push notification to test and preview how a sound
     * rings on real devices (supporting both .mpeg and .wav, custom sound, and custom channels).
     */
    async sendTestSoundNotification({
        userId,
        token,
        sound,
        channelId,
        apnsSound,
        title,
        body,
    }: {
        userId?: string | null | undefined;
        token?: string | undefined;
        sound?: string | undefined;
        channelId?: string | undefined;
        apnsSound?: string | undefined;
        title?: string | undefined;
        body?: string | undefined;
    }) {
        let targetSound = sound;

        // If sound wasn't explicitly provided, read user's preferred sound from DB
        if (!targetSound && userId) {
            const userPref = await UserPreferenceModel.findOne({ user: userId });
            if (userPref && userPref.values) {
                const soundPrefKey =
                    typeof USER_PREFERENCES.VENDOR_ORDER_NOTIFICATION_SOUND === "object"
                        ? USER_PREFERENCES.VENDOR_ORDER_NOTIFICATION_SOUND.key
                        : USER_PREFERENCES.VENDOR_ORDER_NOTIFICATION_SOUND;

                targetSound =
                    userPref.values instanceof Map
                        ? userPref.values.get(soundPrefKey)
                        : (userPref.values as any)[soundPrefKey];
            }
        }

        const resolved = resolvePushSoundAndChannel({
            type: "NEW_VENDOR_ORDER",
            sound: targetSound,
            channelId,
            apnsSound,
        });

        const notificationTitle =
            title || `Test Order Sound (${resolved.sound})`;
        const notificationBody =
            body ||
            `Sound: "${resolved.sound}", Channel: "${resolved.channelId}", iOS APNs: "${resolved.apnsSound}"`;

        const pushData = {
            type: "NEW_VENDOR_ORDER",
            eventType: "SOUND_TEST",
            isTest: "true",
            screen: "VENDOR_ORDER_DETAILS",
            sound: resolved.sound,
            channelId: resolved.channelId,
            apnsSound: resolved.apnsSound,
            click_action: NOTIFICATION_CLICK_ACTIONS.FLUTTER,
        };

        // 1. Direct device token test
        if (token) {
            const pushResult = await sendFirebaseNotificationToToken({
                token,
                title: notificationTitle,
                body: notificationBody,
                data: pushData,
            });

            return {
                success: true,
                message: "Test sound notification sent to device token successfully",
                target: "token",
                token,
                resolved,
                pushResult,
            };
        }

        // 2. User active tokens test
        if (!userId) {
            throw new Error("Either a logged-in user or a device token is required to test push sound");
        }

        const pushResult = await this.sendNotificationToUser({
            userId,
            title: notificationTitle,
            body: notificationBody,
            data: pushData,
        });

        return {
            success: pushResult.success,
            message: pushResult.message,
            target: "user",
            userId,
            resolved,
            pushResult,
        };
    }

    private async findActiveUsersByRole(role: string) {
        return await UserModel.find({
            $or: [
                { role },
                { roles: role },
                { userRole: role },
            ],
            isDeleted: { $ne: true },
            isActive: { $ne: false },
        } as any)
            .select("_id")
            .lean();
    }

    private sanitizeNotificationData(data: Record<string, any>) {
        const sanitizedData: Record<string, string> = {};

        Object.entries(data || {}).forEach(([key, value]) => {
            if (value === undefined || value === null) {
                sanitizedData[key] = "";
                return;
            }

            sanitizedData[key] = value.toString();
        });

        return sanitizedData;
    }
}
