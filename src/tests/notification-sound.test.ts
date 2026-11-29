import assert from "node:assert/strict";
import test from "node:test";
import { resolvePushSoundAndChannel } from "../modules/notification/utils/firebasepush.util.js";
import {
    AVAILABLE_ORDER_SOUNDS,
    NOTIFICATION_CHANNELS,
    NOTIFICATION_CLICK_ACTIONS,
    NOTIFICATION_PAYLOAD_KEYS,
    NOTIFICATION_PRIORITY,
    NOTIFICATION_SOUNDS,
    ORDER_ALERT_NOTIFICATION_TYPES,
    SOUND_TO_CHANNEL_MAP,
    resolveApnsSound,
} from "../modules/notification/constants/notification-sound.constants.js";
import { USER_PREFERENCES } from "../modules/userpreference/constants/userpreference.constants.js";

test("Notification Sound - Vendor new paid order uses order_alert sound and channel", () => {
    const data = {
        type: "NEW_VENDOR_ORDER",
        orderId: "parent_123",
        vendorOrderId: "v_123",
    };

    const result = resolvePushSoundAndChannel(data);

    assert.equal(result.isOrderAlert, true);
    assert.equal(result.sound, "order_alert");
    assert.equal(result.channelId, "new_paid_orders_v1");
    assert.equal(result.apnsSound, "order_alert.wav");
});

test("Notification Sound - Vendor manual delivery status update uses order_alert sound and channel", () => {
    const data = {
        type: "MANUAL_DELIVERY_STATUS_UPDATED",
        deliveryId: "del_123",
        status: "picked_up",
    };

    const result = resolvePushSoundAndChannel(data);

    assert.equal(result.isOrderAlert, true);
    assert.equal(result.sound, "order_alert");
    assert.equal(result.channelId, "new_paid_orders_v1");
    assert.equal(result.apnsSound, "order_alert.wav");
});

test("Notification Sound - Driver paid order matches vendor order sound and channel", () => {
    const driverData = {
        type: "DRIVER_NEW_PAID_ORDER",
        parentOrderId: "p_123",
    };

    const vendorData = {
        type: "NEW_VENDOR_ORDER",
        orderId: "p_123",
    };

    const driverResult = resolvePushSoundAndChannel(driverData);
    const vendorResult = resolvePushSoundAndChannel(vendorData);

    assert.equal(vendorResult.sound, driverResult.sound);
    assert.equal(vendorResult.channelId, driverResult.channelId);
    assert.equal(vendorResult.apnsSound, driverResult.apnsSound);
    assert.equal(vendorResult.sound, "order_alert");
    assert.equal(vendorResult.channelId, "new_paid_orders_v1");
    assert.equal(vendorResult.apnsSound, "order_alert.wav");
});

test("Notification Sound - Explicit sound and channel in payload are honored", () => {
    const data = {
        type: "CUSTOM_ALERT",
        sound: "special_bell",
        channelId: "special_channel",
    };

    const result = resolvePushSoundAndChannel(data);

    assert.equal(result.sound, "special_bell");
    assert.equal(result.channelId, "special_channel");
    assert.equal(result.apnsSound, "special_bell");
});

test("Notification Sound - General notification defaults to default sound and channel", () => {
    const data = {
        type: "admin_notification",
        screen: "NotificationDetails",
    };

    const result = resolvePushSoundAndChannel(data);

    assert.equal(result.isOrderAlert, false);
    assert.equal(result.sound, "default");
    assert.equal(result.channelId, "default");
    assert.equal(result.apnsSound, "default");
});

test("Notification Sound - Empty or undefined data defaults to default sound and channel", () => {
    const resultUndefined = resolvePushSoundAndChannel(undefined);
    assert.equal(resultUndefined.sound, "default");
    assert.equal(resultUndefined.channelId, "default");
    assert.equal(resultUndefined.apnsSound, "default");

    const resultEmpty = resolvePushSoundAndChannel({});
    assert.equal(resultEmpty.sound, "default");
    assert.equal(resultEmpty.channelId, "default");
    assert.equal(resultEmpty.apnsSound, "default");
});

test("Notification Sound - Constants and helpers integrity", () => {
    assert.equal(NOTIFICATION_SOUNDS.ORDER_ALERT, "order_alert");
    assert.equal(NOTIFICATION_SOUNDS.DEFAULT, "default");
    assert.equal(NOTIFICATION_CHANNELS.ORDER_ALERT, "new_paid_orders_v1");
    assert.equal(NOTIFICATION_CHANNELS.DEFAULT, "default");
    assert.equal(NOTIFICATION_CLICK_ACTIONS.FLUTTER, "FLUTTER_NOTIFICATION_CLICK");
    assert.equal(NOTIFICATION_PRIORITY.ANDROID_HIGH, "high");
    assert.equal(NOTIFICATION_PRIORITY.APNS_HIGH, "10");

    assert.equal(resolveApnsSound("order_alert"), "order_alert.wav");
    assert.equal(resolveApnsSound("default"), "default");
    assert.equal(resolveApnsSound("special_bell"), "special_bell");

    assert.ok(ORDER_ALERT_NOTIFICATION_TYPES.includes("DRIVER_NEW_PAID_ORDER"));
    assert.ok(ORDER_ALERT_NOTIFICATION_TYPES.includes("NEW_VENDOR_ORDER"));
    assert.ok(ORDER_ALERT_NOTIFICATION_TYPES.includes("MANUAL_DELIVERY_ASSIGNED"));
});

test("Notification Sound - Vendor preferred sound order_alert_sound_v2 resolves correctly", () => {
    const data = {
        type: "NEW_VENDOR_ORDER",
        orderId: "parent_123",
        sound: NOTIFICATION_SOUNDS.ORDER_ALERT_V2,
    };

    const result = resolvePushSoundAndChannel(data);

    assert.equal(result.isOrderAlert, true);
    assert.equal(result.sound, "order_alert_sound_v2");
    assert.equal(result.channelId, "new_paid_orders_v2");
    assert.equal(result.apnsSound, "order_alert_sound_v2.mpeg");
});

test("Notification Sound - User preference configuration for vendor sound", () => {
    assert.ok(USER_PREFERENCES.VENDOR_ORDER_NOTIFICATION_SOUND);
    assert.equal(USER_PREFERENCES.VENDOR_ORDER_NOTIFICATION_SOUND.key, "vendorOrderNotificationSound");
    assert.equal(USER_PREFERENCES.VENDOR_ORDER_NOTIFICATION_SOUND.type, "string");
    assert.equal(USER_PREFERENCES.VENDOR_ORDER_NOTIFICATION_SOUND.default, "order_alert");
    assert.deepEqual(USER_PREFERENCES.VENDOR_ORDER_NOTIFICATION_SOUND.allowed, [
        "order_alert",
        "order_alert.wav",
        "order_alert.mpeg",
        "order_alert_sound_v2",
        "order_alert_sound_v2.wav",
        "order_alert_sound_v2.mpeg",
    ]);

    assert.equal(AVAILABLE_ORDER_SOUNDS.length, 2);
    assert.equal(AVAILABLE_ORDER_SOUNDS[0].sound, "order_alert");
    assert.equal(AVAILABLE_ORDER_SOUNDS[0].apnsSound, "order_alert.wav");
    assert.equal(AVAILABLE_ORDER_SOUNDS[1].sound, "order_alert_sound_v2");
    assert.equal(AVAILABLE_ORDER_SOUNDS[1].apnsSound, "order_alert_sound_v2.mpeg");
});

test("Notification Sound - Supports both mpeg and wav formats seamlessly", () => {
    // 1. Explicit .wav format
    const wavOrderResult = resolvePushSoundAndChannel({
        type: "NEW_VENDOR_ORDER",
        sound: "order_alert_sound_v2.wav",
    });
    assert.equal(wavOrderResult.sound, "order_alert_sound_v2");
    assert.equal(wavOrderResult.channelId, "new_paid_orders_v2");
    assert.equal(wavOrderResult.apnsSound, "order_alert_sound_v2.wav");

    // 2. Explicit .mpeg format
    const mpegOrderResult = resolvePushSoundAndChannel({
        type: "NEW_VENDOR_ORDER",
        sound: "order_alert.mpeg",
    });
    assert.equal(mpegOrderResult.sound, "order_alert");
    assert.equal(mpegOrderResult.channelId, "new_paid_orders_v1");
    assert.equal(mpegOrderResult.apnsSound, "order_alert.mpeg");

    // 3. Custom explicit apnsSound override
    const explicitApnsResult = resolvePushSoundAndChannel({
        type: "NEW_VENDOR_ORDER",
        sound: "order_alert_sound_v2",
        apnsSound: "custom_alert.mpeg",
    });
    assert.equal(explicitApnsResult.sound, "order_alert_sound_v2");
    assert.equal(explicitApnsResult.channelId, "new_paid_orders_v2");
    assert.equal(explicitApnsResult.apnsSound, "custom_alert.mpeg");
});

test("Notification Sound - Sound test payload verification", () => {
    const testPayload = {
        type: "NEW_VENDOR_ORDER",
        eventType: "SOUND_TEST",
        sound: "order_alert_sound_v2.mpeg",
    };

    const result = resolvePushSoundAndChannel(testPayload);

    assert.equal(result.isOrderAlert, true);
    assert.equal(result.sound, "order_alert_sound_v2");
    assert.equal(result.channelId, "new_paid_orders_v2");
    assert.equal(result.apnsSound, "order_alert_sound_v2.mpeg");
});
