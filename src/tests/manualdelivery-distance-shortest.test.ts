import assert from "node:assert/strict";
import test from "node:test";
import axios from "axios";
import { ManualDeliveryDistanceService } from "../modules/manualdelivery/services/manualdelivery-distance.service.js";
import { DISTANCE_CALCULATION_METHOD } from "../modules/manualdelivery/constants/manualdelivery.constants.js";

test("ManualDeliveryDistanceService - Shortest Route Optimization", async (t) => {
    const originalPost = axios.post;
    const originalGet = axios.get;
    const originalApiKey = process.env.GOOGLE_MAPS_API_KEY;
    const originalOsrmUrl = process.env.OSRM_ROUTING_URL;

    t.after(() => {
        axios.post = originalPost;
        axios.get = originalGet;
        process.env.GOOGLE_MAPS_API_KEY = originalApiKey;
        process.env.OSRM_ROUTING_URL = originalOsrmUrl;
    });

    const distanceService = new ManualDeliveryDistanceService();

    // Kilambakkam to Guduvancheri coordinates (matching the user's scenario)
    const origin = { latitude: 12.8688, longitude: 80.0825 };
    const destination = { latitude: 12.8439, longitude: 80.0601 };

    await t.test("Google Routes API: picks shortest distance among TWO_WHEELER and DRIVE alternative routes", async () => {
        process.env.GOOGLE_MAPS_API_KEY = "dummy-test-key";

        // Mock axios.post for Google Routes API
        // DRIVE returns 7400m (longer highway route)
        // TWO_WHEELER returns [7400m, 5400m] (including 5.4 km shortcut)
        axios.post = (async (url: string, data: any) => {
            if (url.includes("routes.googleapis.com")) {
                if (data.travelMode === "TWO_WHEELER") {
                    return {
                        data: {
                            routes: [
                                { distanceMeters: 7400 },
                                { distanceMeters: 5400 },
                            ],
                        },
                    };
                }
                if (data.travelMode === "DRIVE") {
                    return {
                        data: {
                            routes: [
                                { distanceMeters: 7400 },
                            ],
                        },
                    };
                }
            }
            throw new Error(`Unexpected POST url: ${url}`);
        }) as any;

        const result = await distanceService.calculateDistance(origin, destination);

        assert.equal(result.calculationMethod, DISTANCE_CALCULATION_METHOD.ROAD);
        assert.equal(result.provider, "google_routes");
        assert.equal(result.valueMeters, 5400, "Should select shortest 5400m instead of 7400m");
        assert.equal(result.valueKm, 5.4, "Should be 5.4 km");
    });

    await t.test("Google Directions API: picks shortest distance among alternatives and modes when Routes API fails", async () => {
        process.env.GOOGLE_MAPS_API_KEY = "dummy-test-key";

        // Make Routes API fail
        axios.post = (async () => {
            throw new Error("Routes API unavailable");
        }) as any;

        // Mock Directions API
        axios.get = (async (url: string) => {
            if (url.includes("maps.googleapis.com/maps/api/directions")) {
                if (url.includes("mode=two_wheeler")) {
                    return {
                        data: {
                            status: "OK",
                            routes: [
                                { legs: [{ distance: { value: 7400 } }] },
                                { legs: [{ distance: { value: 5400 } }] },
                            ],
                        },
                    };
                }
                if (url.includes("mode=driving")) {
                    return {
                        data: {
                            status: "OK",
                            routes: [
                                { legs: [{ distance: { value: 7400 } }] },
                            ],
                        },
                    };
                }
            }
            throw new Error(`Unexpected GET url: ${url}`);
        }) as any;

        const result = await distanceService.calculateDistance(origin, destination);

        assert.equal(result.calculationMethod, DISTANCE_CALCULATION_METHOD.ROAD);
        assert.equal(result.provider, "google_directions");
        assert.equal(result.valueMeters, 5400);
        assert.equal(result.valueKm, 5.4);
    });

    await t.test("OSRM: picks shortest route when alternatives=true is enabled", async () => {
        delete process.env.GOOGLE_MAPS_API_KEY;
        process.env.OSRM_ROUTING_URL = "http://osrm.local";

        axios.get = (async (url: string) => {
            if (url.includes("osrm.local")) {
                assert.ok(url.includes("alternatives=true"), "OSRM query must request alternatives");
                return {
                    data: {
                        routes: [
                            { distance: 7400 },
                            { distance: 5400 },
                            { distance: 6200 },
                        ],
                    },
                };
            }
            throw new Error(`Unexpected GET url: ${url}`);
        }) as any;

        const result = await distanceService.calculateDistance(origin, destination);

        assert.equal(result.calculationMethod, DISTANCE_CALCULATION_METHOD.ROAD);
        assert.equal(result.provider, "osrm");
        assert.equal(result.valueMeters, 5400);
        assert.equal(result.valueKm, 5.4);
    });

    await t.test("Haversine fallback calculates straight line when all road APIs fail", async () => {
        delete process.env.GOOGLE_MAPS_API_KEY;
        delete process.env.OSRM_ROUTING_URL;

        const result = await distanceService.calculateDistance(origin, destination);

        assert.equal(result.calculationMethod, DISTANCE_CALCULATION_METHOD.STRAIGHT_LINE);
        assert.equal(result.provider, "haversine");
        assert.ok(result.valueMeters! > 0);
        assert.ok(result.valueKm! > 0);
    });
});
